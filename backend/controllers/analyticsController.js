/**
 * ============================================================
 * Analytics Controller - Performance Metrics and Insights
 * Handles daily analytics, trends, and reporting
 * ============================================================
 */

import Analytics from '../models/Analytics.js';
import Patient from '../models/Patient.js';
import Settings from '../models/Settings.js';
import { AppError, catchAsync } from '../middleware/errorHandler.js';

// @desc    Get today's analytics
// @route   GET /api/analytics
// @access  Private
export const getTodayAnalytics = catchAsync(async (req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Get or create today's analytics
  let analytics = await Analytics.findOne({ date: today });
  
  if (!analytics) {
    // Generate analytics for today
    analytics = await Analytics.updateDailyMetrics(today);
  } else {
    // Update with latest data
    analytics = await Analytics.updateDailyMetrics(today);
  }

  // Get real-time queue status
  const queueStatus = await getRealTimeQueueStatus();

  res.status(200).json({
    success: true,
    data: {
      date: analytics.date,
      metrics: analytics.metrics,
      hourlyTraffic: analytics.hourlyTraffic,
      priorityDistribution: analytics.priorityDistribution,
      waitTimeTrend: analytics.waitTimeTrend,
      patientFlow: analytics.patientFlow,
      realTime: queueStatus
    }
  });
});

// @desc    Get analytics for date range
// @route   GET /api/analytics/range
// @access  Private
export const getAnalyticsRange = catchAsync(async (req, res, next) => {
  const { startDate, endDate, groupBy = 'day' } = req.query;

  if (!startDate || !endDate) {
    return next(new AppError('Start date and end date are required', 400, 'MISSING_DATES'));
  }

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return next(new AppError('Invalid date format', 400, 'INVALID_DATE'));
  }

  if (start > end) {
    return next(new AppError('Start date must be before end date', 400, 'INVALID_DATE_RANGE'));
  }

  // Limit range to prevent excessive queries
  const daysDiff = (end - start) / (1000 * 60 * 60 * 24);
  if (daysDiff > 365) {
    return next(new AppError('Date range cannot exceed 365 days', 400, 'RANGE_TOO_LARGE'));
  }

  // Get analytics for the date range
  const analytics = await Analytics.getAnalyticsRange(start, end);

  // Generate missing analytics for dates in range
  const missingDates = [];
  const currentDate = new Date(start);
  
  while (currentDate <= end) {
    const dateStr = currentDate.toISOString().split('T')[0];
    const exists = analytics.some(a => a.date.toISOString().split('T')[0] === dateStr);
    
    if (!exists) {
      missingDates.push(new Date(currentDate));
    }
    
    currentDate.setDate(currentDate.getDate() + 1);
  }

  // Generate analytics for missing dates
  for (const date of missingDates) {
    try {
      const newAnalytics = await Analytics.updateDailyMetrics(date);
      analytics.push(newAnalytics);
    } catch (error) {
      console.error(`Failed to generate analytics for ${date}:`, error);
    }
  }

  // Sort by date
  analytics.sort((a, b) => a.date - b.date);

  // Group data if requested
  let groupedData = analytics;
  if (groupBy === 'week' || groupBy === 'month') {
    groupedData = groupAnalyticsByPeriod(analytics, groupBy);
  }

  res.status(200).json({
    success: true,
    data: {
      analytics: groupedData,
      summary: calculateSummaryStats(analytics),
      period: { startDate: start, endDate: end, groupBy }
    }
  });
});

// @desc    Get performance insights
// @route   GET /api/analytics/insights
// @access  Private
export const getInsights = catchAsync(async (req, res) => {
  const { period = '7' } = req.query; // Last 7 days by default
  const days = parseInt(period);
  
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const analytics = await Analytics.getAnalyticsRange(startDate, endDate);
  
  if (analytics.length === 0) {
    return res.status(200).json({
      success: true,
      data: {
        insights: [],
        recommendations: ['Start collecting data to generate insights']
      }
    });
  }

  const insights = generateInsights(analytics);
  const recommendations = generateRecommendations(analytics);

  res.status(200).json({
    success: true,
    data: {
      insights,
      recommendations,
      period: `${days} days`,
      dataPoints: analytics.length
    }
  });
});

// @desc    Get peak hours analysis
// @route   GET /api/analytics/peak-hours
// @access  Private
export const getPeakHoursAnalysis = catchAsync(async (req, res) => {
  const { days = 30 } = req.query;
  
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(days));

  const analytics = await Analytics.getAnalyticsRange(startDate, endDate);
  
  // Aggregate hourly traffic across all days
  const hourlyAggregated = {};
  for (let hour = 8; hour <= 20; hour++) {
    hourlyAggregated[`${hour}:00`] = {
      totalPatients: 0,
      totalWaitTime: 0,
      days: 0,
      avgPatients: 0,
      avgWaitTime: 0
    };
  }

  analytics.forEach(day => {
    day.hourlyTraffic.forEach(hour => {
      if (hourlyAggregated[hour.hour]) {
        hourlyAggregated[hour.hour].totalPatients += hour.count;
        hourlyAggregated[hour.hour].totalWaitTime += hour.avgWaitTime || 0;
        hourlyAggregated[hour.hour].days += hour.count > 0 ? 1 : 0;
      }
    });
  });

  // Calculate averages
  Object.keys(hourlyAggregated).forEach(hour => {
    const data = hourlyAggregated[hour];
    data.avgPatients = data.days > 0 ? Math.round(data.totalPatients / analytics.length) : 0;
    data.avgWaitTime = data.days > 0 ? Math.round(data.totalWaitTime / data.days) : 0;
  });

  // Identify peak hours
  const peakHours = Object.entries(hourlyAggregated)
    .sort(([,a], [,b]) => b.avgPatients - a.avgPatients)
    .slice(0, 3)
    .map(([hour, data]) => ({ hour, ...data }));

  res.status(200).json({
    success: true,
    data: {
      peakHours,
      hourlyBreakdown: hourlyAggregated,
      analysisPeriod: `${days} days`,
      totalDaysAnalyzed: analytics.length
    }
  });
});

// @desc    Get wait time analysis
// @route   GET /api/analytics/wait-times
// @access  Private
export const getWaitTimeAnalysis = catchAsync(async (req, res) => {
  const { days = 7 } = req.query;
  
  const endDate = new Date();
  endDate.setHours(23, 59, 59, 999);
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(days));
  startDate.setHours(0, 0, 0, 0);

  // Get completed patients for analysis
  const completedPatients = await Patient.find({
    status: 'completed',
    arrivalTime: { $gte: startDate, $lte: endDate },
    consultationStart: { $exists: true }
  }).select('arrivalTime consultationStart consultationEnd priority');

  if (completedPatients.length === 0) {
    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalPatients: 0,
          avgWaitTime: 0,
          avgConsultationTime: 0
        },
        byPriority: {},
        trends: []
      }
    });
  }

  // Calculate wait times and consultation times
  const waitTimes = [];
  const consultationTimes = [];
  const byPriority = { normal: [], senior: [], emergency: [] };

  completedPatients.forEach(patient => {
    const waitTime = (patient.consultationStart - patient.arrivalTime) / (1000 * 60); // minutes
    const consultationTime = patient.consultationEnd ? 
      (patient.consultationEnd - patient.consultationStart) / (1000 * 60) : null;

    if (waitTime >= 0 && waitTime < 480) { // Filter unrealistic values
      waitTimes.push(waitTime);
      byPriority[patient.priority].push(waitTime);
    }

    if (consultationTime && consultationTime > 0 && consultationTime < 240) {
      consultationTimes.push(consultationTime);
    }
  });

  // Calculate statistics
  const avgWaitTime = waitTimes.length > 0 ? 
    Math.round(waitTimes.reduce((a, b) => a + b, 0) / waitTimes.length) : 0;
  
  const avgConsultationTime = consultationTimes.length > 0 ? 
    Math.round(consultationTimes.reduce((a, b) => a + b, 0) / consultationTimes.length) : 0;

  // Priority breakdown
  const priorityStats = {};
  Object.keys(byPriority).forEach(priority => {
    const times = byPriority[priority];
    priorityStats[priority] = {
      count: times.length,
      avgWaitTime: times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0,
      maxWaitTime: times.length > 0 ? Math.round(Math.max(...times)) : 0,
      minWaitTime: times.length > 0 ? Math.round(Math.min(...times)) : 0
    };
  });

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalPatients: completedPatients.length,
        avgWaitTime,
        avgConsultationTime,
        analysisPeriod: `${days} days`
      },
      byPriority: priorityStats,
      distribution: {
        waitTimes: createDistribution(waitTimes),
        consultationTimes: createDistribution(consultationTimes)
      }
    }
  });
});

// @desc    Export analytics data
// @route   GET /api/analytics/export
// @access  Private
export const exportAnalytics = catchAsync(async (req, res, next) => {
  const { startDate, endDate, format = 'json' } = req.query;

  if (!startDate || !endDate) {
    return next(new AppError('Start date and end date are required', 400, 'MISSING_DATES'));
  }

  const analytics = await Analytics.getAnalyticsRange(new Date(startDate), new Date(endDate));

  if (format === 'csv') {
    // Convert to CSV format
    const csvData = convertToCSV(analytics);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=analytics-export.csv');
    return res.send(csvData);
  }

  res.status(200).json({
    success: true,
    data: {
      analytics,
      exported: new Date(),
      period: { startDate, endDate },
      totalRecords: analytics.length
    }
  });
});

// Helper Functions

async function getRealTimeQueueStatus() {
  const today = new Date();
  const startOfDay = new Date(today.setHours(0, 0, 0, 0));
  const endOfDay = new Date(today.setHours(23, 59, 59, 999));

  const [waiting, serving, completed, emergency] = await Promise.all([
    Patient.countDocuments({ 
      status: 'waiting', 
      arrivalTime: { $gte: startOfDay, $lte: endOfDay } 
    }),
    Patient.findOne({ 
      status: 'serving',
      arrivalTime: { $gte: startOfDay, $lte: endOfDay } 
    }),
    Patient.countDocuments({ 
      status: 'completed',
      arrivalTime: { $gte: startOfDay, $lte: endOfDay } 
    }),
    Patient.countDocuments({ 
      status: 'waiting',
      priority: 'emergency',
      arrivalTime: { $gte: startOfDay, $lte: endOfDay } 
    })
  ]);

  return {
    waiting,
    serving: serving ? serving.tokenNumber : null,
    completed,
    emergency,
    lastUpdated: new Date()
  };
}

function groupAnalyticsByPeriod(analytics, groupBy) {
  const grouped = {};
  
  analytics.forEach(day => {
    let key;
    const date = new Date(day.date);
    
    if (groupBy === 'week') {
      // Get start of week (Monday)
      const startOfWeek = new Date(date);
      startOfWeek.setDate(date.getDate() - date.getDay() + 1);
      key = startOfWeek.toISOString().split('T')[0];
    } else if (groupBy === 'month') {
      key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    }
    
    if (!grouped[key]) {
      grouped[key] = {
        period: key,
        totalPatients: 0,
        totalConsultations: 0,
        avgWaitTime: 0,
        days: []
      };
    }
    
    grouped[key].totalPatients += day.metrics.patientsServed;
    grouped[key].totalConsultations += day.metrics.patientsServed;
    grouped[key].days.push(day);
  });
  
  // Calculate averages for grouped periods
  Object.values(grouped).forEach(period => {
    const totalWaitTime = period.days.reduce((sum, day) => sum + (day.metrics.averageWaitTime || 0), 0);
    period.avgWaitTime = period.days.length > 0 ? Math.round(totalWaitTime / period.days.length) : 0;
  });
  
  return Object.values(grouped);
}

function calculateSummaryStats(analytics) {
  if (analytics.length === 0) return null;
  
  const totalPatients = analytics.reduce((sum, day) => sum + day.metrics.patientsServed, 0);
  const avgConsultationTime = analytics.reduce((sum, day) => sum + (day.metrics.averageConsultationTime || 0), 0) / analytics.length;
  const avgWaitTime = analytics.reduce((sum, day) => sum + (day.metrics.averageWaitTime || 0), 0) / analytics.length;
  
  return {
    totalPatients: Math.round(totalPatients),
    avgDailyPatients: Math.round(totalPatients / analytics.length),
    avgConsultationTime: Math.round(avgConsultationTime),
    avgWaitTime: Math.round(avgWaitTime),
    totalDays: analytics.length
  };
}

function generateInsights(analytics) {
  const insights = [];
  
  if (analytics.length < 2) return insights;
  
  // Trend analysis
  const recent = analytics.slice(-3);
  const earlier = analytics.slice(-7, -4);
  
  if (recent.length >= 2 && earlier.length >= 2) {
    const recentAvg = recent.reduce((sum, day) => sum + day.metrics.patientsServed, 0) / recent.length;
    const earlierAvg = earlier.reduce((sum, day) => sum + day.metrics.patientsServed, 0) / earlier.length;
    
    if (recentAvg > earlierAvg * 1.1) {
      insights.push({
        type: 'trend',
        message: 'Patient volume is increasing',
        value: `${Math.round(((recentAvg - earlierAvg) / earlierAvg) * 100)}% increase`
      });
    } else if (recentAvg < earlierAvg * 0.9) {
      insights.push({
        type: 'trend',
        message: 'Patient volume is decreasing',
        value: `${Math.round(((earlierAvg - recentAvg) / earlierAvg) * 100)}% decrease`
      });
    }
  }
  
  // Peak hour analysis
  const allHourlyData = {};
  analytics.forEach(day => {
    day.hourlyTraffic.forEach(hour => {
      if (!allHourlyData[hour.hour]) allHourlyData[hour.hour] = 0;
      allHourlyData[hour.hour] += hour.count;
    });
  });
  
  const peakHour = Object.entries(allHourlyData).reduce((max, [hour, count]) => 
    count > max.count ? { hour, count } : max, { hour: '', count: 0 });
    
  if (peakHour.count > 0) {
    insights.push({
      type: 'peak',
      message: `Peak hour is ${peakHour.hour}`,
      value: `${Math.round(peakHour.count / analytics.length)} avg patients/day`
    });
  }
  
  return insights;
}

function generateRecommendations(analytics) {
  const recommendations = [];
  
  if (analytics.length === 0) return recommendations;
  
  const avgWaitTime = analytics.reduce((sum, day) => sum + (day.metrics.averageWaitTime || 0), 0) / analytics.length;
  const avgConsultationTime = analytics.reduce((sum, day) => sum + (day.metrics.averageConsultationTime || 0), 0) / analytics.length;
  
  if (avgWaitTime > 30) {
    recommendations.push('Consider increasing consultation time accuracy or adding more service windows during peak hours');
  }
  
  if (avgConsultationTime > 20) {
    recommendations.push('Review consultation processes - current average is above typical 15-minute standard');
  }
  
  // Priority distribution analysis
  const priorityTotals = { normal: 0, senior: 0, emergency: 0 };
  analytics.forEach(day => {
    priorityTotals.normal += day.priorityDistribution.normal || 0;
    priorityTotals.senior += day.priorityDistribution.senior || 0;
    priorityTotals.emergency += day.priorityDistribution.emergency || 0;
  });
  
  const totalPatients = priorityTotals.normal + priorityTotals.senior + priorityTotals.emergency;
  if (totalPatients > 0) {
    const emergencyPercent = (priorityTotals.emergency / totalPatients) * 100;
    if (emergencyPercent > 15) {
      recommendations.push('High emergency cases detected - consider dedicated emergency consultation slots');
    }
  }
  
  return recommendations;
}

function createDistribution(values) {
  if (values.length === 0) return [];
  
  const max = Math.max(...values);
  const min = Math.min(...values);
  const bucketSize = Math.max(1, Math.ceil((max - min) / 10));
  const buckets = {};
  
  for (let i = 0; i < 10; i++) {
    const bucketMin = min + (i * bucketSize);
    const bucketMax = min + ((i + 1) * bucketSize);
    buckets[`${bucketMin}-${bucketMax}`] = 0;
  }
  
  values.forEach(value => {
    const bucketIndex = Math.min(9, Math.floor((value - min) / bucketSize));
    const bucketMin = min + (bucketIndex * bucketSize);
    const bucketMax = min + ((bucketIndex + 1) * bucketSize);
    const key = `${bucketMin}-${bucketMax}`;
    buckets[key]++;
  });
  
  return Object.entries(buckets).map(([range, count]) => ({ range, count }));
}

function convertToCSV(analytics) {
  const headers = [
    'Date', 'Patients Served', 'Average Consultation Time', 'Average Wait Time', 
    'Peak Hour', 'Normal Priority', 'Senior Priority', 'Emergency Priority'
  ];
  
  let csv = headers.join(',') + '\n';
  
  analytics.forEach(day => {
    const row = [
      day.date.toISOString().split('T')[0],
      day.metrics.patientsServed,
      day.metrics.averageConsultationTime,
      day.metrics.averageWaitTime,
      day.metrics.peakHour,
      day.priorityDistribution.normal,
      day.priorityDistribution.senior,
      day.priorityDistribution.emergency
    ];
    csv += row.join(',') + '\n';
  });
  
  return csv;
}