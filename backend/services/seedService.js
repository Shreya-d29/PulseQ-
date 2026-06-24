/**
 * ============================================================
 * Seed Service - Database Initialization and Demo Data
 * Creates default users, settings, and sample data
 * ============================================================
 */

import User from '../models/User.js';
import Settings from '../models/Settings.js';
import Patient from '../models/Patient.js';
import Analytics from '../models/Analytics.js';

// Default users for the system
const defaultUsers = [
  {
    username: 'admin',
    password: 'admin123',
    role: 'admin',
    fullName: 'System Administrator',
    email: 'admin@pulseq.com',
    permissions: {
      manageQueue: true,
      viewAnalytics: true,
      manageUsers: true,
      systemSettings: true
    }
  },
  {
    username: 'receptionist',
    password: 'receptionist123',
    role: 'receptionist',
    fullName: 'Front Desk Receptionist',
    email: 'receptionist@pulseq.com',
    permissions: {
      manageQueue: true,
      viewAnalytics: true,
      manageUsers: false,
      systemSettings: false
    }
  },
  {
    username: 'doctor',
    password: 'doctor123',
    role: 'doctor',
    fullName: 'Dr. Healthcare Provider',
    email: 'doctor@pulseq.com',
    permissions: {
      manageQueue: false,
      viewAnalytics: true,
      manageUsers: false,
      systemSettings: false
    }
  }
];

// Sample patient data for demonstration
const samplePatients = [
  {
    name: 'Rajesh Kumar',
    phone: '9876543210',
    priority: 'normal'
  },
  {
    name: 'Priya Sharma',
    phone: '9876543211',
    priority: 'senior'
  },
  {
    name: 'Amit Patel',
    phone: '9876543212',
    priority: 'emergency'
  },
  {
    name: 'Sunita Devi',
    phone: '9876543213',
    priority: 'senior'
  },
  {
    name: 'Vikram Singh',
    phone: '9876543214',
    priority: 'normal'
  },
  {
    name: 'Meera Gupta',
    phone: '9876543215',
    priority: 'normal'
  },
  {
    name: 'Rahul Joshi',
    phone: '9876543216',
    priority: 'emergency'
  },
  {
    name: 'Kavita Reddy',
    phone: '9876543217',
    priority: 'normal'
  }
];

/**
 * Create default users if they don't exist
 */
export const seedUsers = async () => {
  try {
    console.log('🌱 Seeding default users...');

    for (const userData of defaultUsers) {
      const existingUser = await User.findOne({ username: userData.username });
      
      if (!existingUser) {
        await User.create(userData);
        console.log(`✅ Created user: ${userData.username} (${userData.role})`);
      } else {
        console.log(`⏭️  User already exists: ${userData.username}`);
      }
    }

    console.log('✅ User seeding completed');
  } catch (error) {
    console.error('❌ Error seeding users:', error);
    throw error;
  }
};

/**
 * Create default settings if they don't exist
 */
export const seedSettings = async () => {
  try {
    console.log('🌱 Seeding default settings...');

    const existingSettings = await Settings.findOne();
    
    if (!existingSettings) {
      await Settings.create({
        clinicName: 'PulseQ Healthcare Center',
        clinicAddress: '123 Medical District, Healthcare City, HC 12345',
        clinicPhone: '+91 98765-43210',
        averageConsultationTime: 15,
        voiceEnabled: true,
        defaultLanguage: 'en',
        ocrEnabled: true,
        ocrConfidenceThreshold: 60
      });
      console.log('✅ Created default settings');
    } else {
      console.log('⏭️  Settings already exist');
    }

    console.log('✅ Settings seeding completed');
  } catch (error) {
    console.error('❌ Error seeding settings:', error);
    throw error;
  }
};

/**
 * Create sample patients for demonstration
 */
export const seedSamplePatients = async () => {
  try {
    console.log('🌱 Seeding sample patients...');

    // Only seed if no patients exist today
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    const existingPatientsCount = await Patient.countDocuments({
      arrivalTime: { $gte: startOfDay, $lte: endOfDay }
    });

    if (existingPatientsCount === 0) {
      let tokenNumber = 1;

      for (const patientData of samplePatients) {
        // Create arrival times spread throughout the day
        const arrivalTime = new Date(startOfDay);
        arrivalTime.setHours(9 + Math.floor(tokenNumber / 2)); // Start from 9 AM
        arrivalTime.setMinutes(Math.random() * 60);

        const patient = await Patient.create({
          tokenNumber,
          name: patientData.name,
          phone: patientData.phone,
          priority: patientData.priority,
          status: tokenNumber <= 2 ? 'completed' : 'waiting', // First 2 are completed
          arrivalTime
        });

        // Set consultation times for completed patients
        if (patient.status === 'completed') {
          patient.consultationStart = new Date(arrivalTime.getTime() + 10 * 60000); // 10 min wait
          patient.consultationEnd = new Date(patient.consultationStart.getTime() + 15 * 60000); // 15 min consultation
          await patient.save();
        }

        console.log(`✅ Created sample patient: ${patient.name} (Token #${tokenNumber})`);
        tokenNumber++;
      }

      // Update analytics for today
      await Analytics.updateDailyMetrics(new Date());

      console.log('✅ Sample patients seeding completed');
    } else {
      console.log('⏭️  Patients already exist for today');
    }
  } catch (error) {
    console.error('❌ Error seeding sample patients:', error);
    throw error;
  }
};

/**
 * Seed historical analytics data for demonstration
 */
export const seedHistoricalAnalytics = async () => {
  try {
    console.log('🌱 Seeding historical analytics...');

    const existingAnalytics = await Analytics.countDocuments();
    
    if (existingAnalytics === 0) {
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 30); // Last 30 days

      const currentDate = new Date(startDate);
      
      while (currentDate <= endDate) {
        // Skip weekends for more realistic data
        if (currentDate.getDay() !== 0 && currentDate.getDay() !== 6) {
          await generateDayAnalytics(new Date(currentDate));
        }
        currentDate.setDate(currentDate.getDate() + 1);
      }

      console.log('✅ Historical analytics seeding completed');
    } else {
      console.log('⏭️  Historical analytics already exist');
    }
  } catch (error) {
    console.error('❌ Error seeding historical analytics:', error);
    throw error;
  }
};

/**
 * Generate analytics for a specific day
 */
async function generateDayAnalytics(date) {
  const dayOfWeek = date.getDay();
  const basePatientCount = dayOfWeek === 1 || dayOfWeek === 5 ? 25 : 15; // Monday/Friday busier
  const patientsServed = basePatientCount + Math.floor(Math.random() * 10);
  
  const averageConsultationTime = 12 + Math.floor(Math.random() * 8); // 12-20 minutes
  const averageWaitTime = 15 + Math.floor(Math.random() * 20); // 15-35 minutes
  
  // Generate hourly traffic
  const hourlyTraffic = [];
  for (let hour = 8; hour <= 20; hour++) {
    let count = 0;
    
    // Peak hours: 10-12, 17-19
    if ((hour >= 10 && hour <= 12) || (hour >= 17 && hour <= 19)) {
      count = Math.floor(Math.random() * 5) + 3; // 3-7 patients
    } else if (hour >= 9 && hour <= 18) {
      count = Math.floor(Math.random() * 3) + 1; // 1-3 patients
    }
    
    hourlyTraffic.push({
      hour: `${hour}:00`,
      count,
      avgWaitTime: Math.floor(Math.random() * 30) + 10
    });
  }
  
  // Find peak hour
  const peakHour = hourlyTraffic.reduce((max, hour) => 
    hour.count > max.count ? hour : max, { hour: 'N/A', count: 0 }
  );
  
  // Priority distribution
  const priorityDistribution = {
    normal: Math.floor(patientsServed * 0.7),
    senior: Math.floor(patientsServed * 0.2),
    emergency: Math.floor(patientsServed * 0.1)
  };
  
  // Wait time trend
  const waitTimeTrend = [];
  for (let hour = 8; hour <= 20; hour += 2) {
    waitTimeTrend.push({
      time: `${hour}:00`,
      averageWait: Math.floor(Math.random() * 25) + 10,
      patientCount: Math.floor(Math.random() * 5) + 1
    });
  }
  
  await Analytics.create({
    date,
    metrics: {
      patientsServed,
      averageConsultationTime,
      averageWaitTime,
      peakHour: peakHour.hour,
      consultationEfficiency: Math.floor(Math.random() * 20) + 75 // 75-95%
    },
    hourlyTraffic,
    priorityDistribution,
    waitTimeTrend,
    patientFlow: {
      checkedIn: patientsServed + Math.floor(Math.random() * 3),
      consulted: patientsServed,
      noShows: Math.floor(Math.random() * 2),
      cancelled: Math.floor(Math.random() * 2)
    }
  });
}

/**
 * Clean up old data (for maintenance)
 */
export const cleanupOldData = async () => {
  try {
    console.log('🧹 Cleaning up old data...');

    // Remove patients older than 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const deletedPatients = await Patient.deleteMany({
      arrivalTime: { $lt: thirtyDaysAgo }
    });

    console.log(`✅ Cleaned up ${deletedPatients.deletedCount} old patients`);

    // Remove analytics older than 1 year (keep for settings.analyticsRetention days)
    const settings = await Settings.getCurrentSettings();
    const retentionDate = new Date();
    retentionDate.setDate(retentionDate.getDate() - settings.analyticsRetention);

    const deletedAnalytics = await Analytics.deleteMany({
      date: { $lt: retentionDate }
    });

    console.log(`✅ Cleaned up ${deletedAnalytics.deletedCount} old analytics records`);
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
    throw error;
  }
};

/**
 * Initialize all seed data
 */
export const initializeDatabase = async () => {
  try {
    console.log('🚀 Initializing PulseQ database...');

    // Skip database operations in demo mode without real database
    if (process.env.NODE_ENV === 'development' && !process.env.MONGODB_URI_OVERRIDE) {
      console.log('📌 Running in demo mode - skipping actual database seeding');
      console.log('✅ Demo data available in memory');
      return;
    }

    await seedUsers();
    await seedSettings();
    
    // Only seed demo data in development
    if (process.env.NODE_ENV === 'development') {
      await seedSamplePatients();
      await seedHistoricalAnalytics();
    }

    console.log('🎉 Database initialization completed successfully!');
  } catch (error) {
    console.error('💥 Database initialization failed:', error);
    throw error;
  }
};