/**
 * ============================================================
 * Analytics Model - Daily Performance Metrics
 * Tracks consultation patterns, wait times, and clinic efficiency
 * ============================================================
 */

import mongoose from 'mongoose';

const analyticsSchema = new mongoose.Schema({
  // Date for this analytics entry (unique per day)
  date: {
    type: Date,
    required: true,
    unique: true,
    index: true
  },
  
  // Daily Metrics
  metrics: {
    // Total patients processed
    patientsServed: {
      type: Number,
      default: 0,
      min: 0
    },
    
    // Average consultation duration in minutes
    averageConsultationTime: {
      type: Number,
      default: 0,
      min: 0
    },
    
    // Average waiting time in minutes
    averageWaitTime: {
      type: Number,
      default: 0,
      min: 0
    },
    
    // Peak hour of the day
    peakHour: {
      type: String,
      default: 'N/A'
    },
    
    // Total operating hours
    totalOperatingHours: {
      type: Number,
      default: 0
    },
    
    // Efficiency metrics
    consultationEfficiency: {
      type: Number, // percentage
      default: 0,
      min: 0,
      max: 100
    }
  },
  
  // Hourly Traffic Distribution (8 AM to 8 PM)
  hourlyTraffic: [{
    hour: {
      type: String,
      required: true
    },
    count: {
      type: Number,
      default: 0,
      min: 0
    },
    avgWaitTime: {
      type: Number,
      default: 0
    }
  }],
  
  // Priority Distribution
  priorityDistribution: {
    normal: {
      type: Number,
      default: 0,
      min: 0
    },
    senior: {
      type: Number,
      default: 0,
      min: 0
    },
    emergency: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  
  // Wait Time Trends throughout the day
  waitTimeTrend: [{
    time: String,
    averageWait: Number,
    patientCount: Number
  }],
  
  // Patient Flow Data
  patientFlow: {
    checkedIn: { type: Number, default: 0 },
    consulted: { type: Number, default: 0 },
    noShows: { type: Number, default: 0 },
    cancelled: { type: Number, default: 0 }
  },
  
  // System Performance
  systemMetrics: {
    avgResponseTime: Number,
    uptime: Number,
    errorRate: { type: Number, default: 0 }
  }
}, {
  timestamps: true
});

// Initialize hourly traffic for a new day
analyticsSchema.methods.initializeHourlyTraffic = function() {
  if (this.hourlyTraffic.length === 0) {
    for (let hour = 8; hour <= 20; hour++) {
      this.hourlyTraffic.push({
        hour: `${hour}:00`,
        count: 0,
        avgWaitTime: 0
      });
    }
  }
};

// Static method to get or create today's analytics
analyticsSchema.statics.getTodayAnalytics = async function() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  let analytics = await this.findOne({ date: today });
  if (!analytics) {
    analytics = new this({ date: today });
    analytics.initializeHourlyTraffic();
    await analytics.save();
  }
  
  return analytics;
};

// Static method to update daily metrics from patient data
analyticsSchema.statics.updateDailyMetrics = async function(date = new Date()) {
  const Patient = mongoose.model('Patient');
  
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);
  
  // Get all patients for the day
  const dailyPatients = await Patient.find({
    arrivalTime: { $gte: startOfDay, $lte: endOfDay }
  });
  
  // Get completed patients for calculations
  const completedPatients = dailyPatients.filter(p => 
    p.status === 'completed' && p.consultationStart && p.consultationEnd
  );
  
  // Calculate metrics
  const patientsServed = completedPatients.length;
  const totalConsultationTime = completedPatients.reduce((sum, p) => {
    const duration = (p.consultationEnd - p.consultationStart) / (1000 * 60);
    return sum + (duration > 0 && duration < 240 ? duration : 0);
  }, 0);
  
  const averageConsultationTime = patientsServed > 0 ? 
    Math.round(totalConsultationTime / patientsServed) : 0;
  
  // Calculate average wait time
  const totalWaitTime = completedPatients.reduce((sum, p) => {
    if (p.consultationStart && p.arrivalTime) {
      const waitTime = (p.consultationStart - p.arrivalTime) / (1000 * 60);
      return sum + (waitTime >= 0 ? waitTime : 0);
    }
    return sum;
  }, 0);
  
  const averageWaitTime = patientsServed > 0 ? 
    Math.round(totalWaitTime / patientsServed) : 0;
  
  // Calculate hourly traffic
  const hourlyTraffic = [];
  for (let hour = 8; hour <= 20; hour++) {
    const hourStart = new Date(startOfDay);
    hourStart.setHours(hour, 0, 0, 0);
    const hourEnd = new Date(startOfDay);
    hourEnd.setHours(hour, 59, 59, 999);
    
    const hourPatients = dailyPatients.filter(p => 
      p.arrivalTime >= hourStart && p.arrivalTime <= hourEnd
    );
    
    const hourCompleted = hourPatients.filter(p => 
      p.status === 'completed' && p.consultationStart && p.arrivalTime
    );
    
    const hourAvgWait = hourCompleted.length > 0 ? 
      hourCompleted.reduce((sum, p) => {
        const wait = (p.consultationStart - p.arrivalTime) / (1000 * 60);
        return sum + (wait >= 0 ? wait : 0);
      }, 0) / hourCompleted.length : 0;
    
    hourlyTraffic.push({
      hour: `${hour}:00`,
      count: hourPatients.length,
      avgWaitTime: Math.round(hourAvgWait)
    });
  }
  
  // Find peak hour
  const peakHourData = hourlyTraffic.reduce((max, hour) => 
    hour.count > max.count ? hour : max, { hour: 'N/A', count: 0 }
  );
  
  // Priority distribution
  const priorityDistribution = {
    normal: dailyPatients.filter(p => p.priority === 'normal').length,
    senior: dailyPatients.filter(p => p.priority === 'senior').length,
    emergency: dailyPatients.filter(p => p.priority === 'emergency').length
  };
  
  // Wait time trend (every 2 hours)
  const waitTimeTrend = [];
  for (let hour = 8; hour <= 20; hour += 2) {
    const periodStart = new Date(startOfDay);
    periodStart.setHours(hour, 0, 0, 0);
    const periodEnd = new Date(startOfDay);
    periodEnd.setHours(hour + 1, 59, 59, 999);
    
    const periodPatients = completedPatients.filter(p => 
      p.arrivalTime >= periodStart && p.arrivalTime <= periodEnd
    );
    
    if (periodPatients.length > 0) {
      const avgWait = periodPatients.reduce((sum, p) => {
        const wait = (p.consultationStart - p.arrivalTime) / (1000 * 60);
        return sum + (wait >= 0 ? wait : 0);
      }, 0) / periodPatients.length;
      
      waitTimeTrend.push({
        time: `${hour}:00`,
        averageWait: Math.round(avgWait),
        patientCount: periodPatients.length
      });
    }
  }
  
  // Update or create analytics record
  const analytics = await this.findOneAndUpdate(
    { date: startOfDay },
    {
      $set: {
        'metrics.patientsServed': patientsServed,
        'metrics.averageConsultationTime': averageConsultationTime,
        'metrics.averageWaitTime': averageWaitTime,
        'metrics.peakHour': peakHourData.hour,
        'metrics.consultationEfficiency': patientsServed > 0 ? 
          Math.round((patientsServed / Math.max(dailyPatients.length, 1)) * 100) : 0,
        hourlyTraffic: hourlyTraffic,
        priorityDistribution: priorityDistribution,
        waitTimeTrend: waitTimeTrend,
        'patientFlow.checkedIn': dailyPatients.length,
        'patientFlow.consulted': patientsServed,
        'patientFlow.noShows': Math.max(0, dailyPatients.length - patientsServed)
      }
    },
    { upsert: true, new: true }
  );
  
  return analytics;
};

// Static method to get analytics for date range
analyticsSchema.statics.getAnalyticsRange = async function(startDate, endDate) {
  return this.find({
    date: {
      $gte: new Date(startDate),
      $lte: new Date(endDate)
    }
  }).sort({ date: 1 });
};

const Analytics = mongoose.model('Analytics', analyticsSchema);

export default Analytics;