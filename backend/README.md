# PulseQ Backend - Healthcare Queue Management System

A comprehensive Node.js backend for managing healthcare queues with real-time updates, analytics, and OCR capabilities.

## 🚀 Features

- **Queue Management**: Add patients, call next, complete consultations
- **Real-time Updates**: Socket.IO for instant queue updates
- **OCR Integration**: Tesseract.js for token number extraction from images
- **Analytics Dashboard**: Comprehensive reporting and insights
- **Multi-user Authentication**: Admin, Receptionist, and Doctor roles
- **Voice Announcements**: Multi-language support (English, Hindi, Marathi)
- **AI Wait Prediction**: Dynamic wait time calculation based on historical data
- **Priority Queue**: Emergency, Senior, and Normal priority handling

## 🛠️ Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: MongoDB Atlas
- **Real-time**: Socket.IO
- **Authentication**: JWT with bcrypt
- **File Upload**: Multer
- **OCR**: Tesseract.js
- **Security**: Helmet, CORS, Rate Limiting
- **Validation**: Custom middleware with sanitization

## 📦 Installation

1. **Clone and navigate to backend directory**:
   ```bash
   cd backend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Environment Setup**:
   ```bash
   cp .env.example .env
   ```

4. **Configure environment variables** in `.env`:
   ```env
   # Server Configuration
   PORT=5000
   NODE_ENV=development
   
   # MongoDB Configuration (Replace with your MongoDB Atlas URI)
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/pulseq?retryWrites=true&w=majority
   
   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   JWT_EXPIRES_IN=7d
   
   # CORS Configuration
   FRONTEND_URL=http://localhost:5173
   ```

5. **MongoDB Atlas Setup**:
   - Create a free account at [MongoDB Atlas](https://www.mongodb.com/atlas)
   - Create a new cluster
   - Add your IP address to the network access list
   - Create a database user
   - Get your connection string and update `MONGODB_URI`

6. **Start the server**:
   ```bash
   # Development mode with auto-reload
   npm run dev
   
   # Production mode
   npm start
   ```

## 🌐 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile
- `PUT /api/auth/password` - Change password

### Patient Management
- `GET /api/patients` - Get all patients
- `POST /api/patients` - Add new patient
- `POST /api/patients/token` - Add patient by token (OCR)
- `PUT /api/patients/call-next` - Call next patient
- `PUT /api/patients/:id/complete` - Complete consultation
- `DELETE /api/patients/:id` - Remove patient
- `GET /api/patients/token/:tokenNumber` - Track patient by token
- `GET /api/patients/queue-status` - Get queue statistics
- `GET /api/patients/waiting-room` - Get waiting room display data

### OCR Processing
- `POST /api/ocr/upload` - Upload and process image
- `POST /api/ocr/process` - Process base64 image
- `GET /api/ocr/status` - Get OCR system status

### Analytics
- `GET /api/analytics` - Get today's analytics
- `GET /api/analytics/range` - Get date range analytics
- `GET /api/analytics/insights` - Get performance insights
- `GET /api/analytics/peak-hours` - Get peak hours analysis
- `GET /api/analytics/wait-times` - Get wait time analysis
- `GET /api/analytics/export` - Export analytics data

### Settings
- `GET /api/settings` - Get current settings
- `PUT /api/settings` - Update settings
- `GET /api/settings/hours` - Get operating hours
- `PUT /api/settings/hours` - Update operating hours

## 🔌 Socket.IO Events

### Client Events
- `subscribe:waiting-room` - Subscribe to waiting room updates
- `subscribe:token-tracking` - Subscribe to specific token updates
- `subscribe:dashboard` - Subscribe to dashboard updates
- `subscribe:analytics` - Subscribe to analytics updates

### Server Events
- `queueUpdated` - Queue state changed
- `currentTokenUpdated` - Currently serving token changed
- `patientUpdated` - Specific patient status changed
- `analyticsUpdated` - Analytics data updated
- `notification` - System notification
- `emergencyAlert` - Emergency patient alert

## 👥 Default Users

The system initializes with these default users:

| Username | Password | Role | Permissions |
|----------|----------|------|-------------|
| admin | admin123 | admin | Full access |
| receptionist | receptionist123 | receptionist | Queue management, analytics |
| doctor | doctor123 | doctor | View analytics only |

⚠️ **Change default passwords in production!**

## 📊 Database Models

### Patient
```javascript
{
  tokenNumber: Number,        // Unique daily token
  name: String,              // Patient name
  phone: String,             // Contact number
  priority: String,          // normal, senior, emergency
  status: String,            // waiting, serving, completed
  arrivalTime: Date,         // Check-in time
  consultationStart: Date,   // When called
  consultationEnd: Date,     // When completed
  estimatedWait: Number,     // AI-predicted wait time
  ocrMetadata: Object        // OCR processing data
}
```

### User
```javascript
{
  username: String,          // Login username
  password: String,          // Hashed password
  role: String,              // admin, receptionist, doctor
  fullName: String,          // Display name
  email: String,             // Email address
  permissions: Object,       // Feature permissions
  isActive: Boolean          // Account status
}
```

### Analytics
```javascript
{
  date: Date,                // Analysis date
  metrics: Object,           // Daily metrics
  hourlyTraffic: Array,      // Hour-by-hour data
  priorityDistribution: Object, // Priority breakdown
  waitTimeTrend: Array,      // Wait time patterns
  patientFlow: Object        // Patient flow stats
}
```

## 🔧 Configuration

### OCR Settings
- Supported formats: PNG, JPG, JPEG, GIF, BMP
- Maximum file size: 5MB
- Languages: English, Hindi
- Confidence threshold: 30-95%

### Queue Management
- Priority order: Emergency > Senior > Normal
- Within same priority: First-come, first-served
- Automatic wait time calculation
- Real-time updates via WebSocket

### Security Features
- JWT authentication with 7-day expiration
- bcrypt password hashing (12 rounds)
- Rate limiting (100 requests per 15 minutes)
- CORS protection
- Input validation and sanitization
- Helmet security headers

## 🚀 Deployment

### Render (Recommended)
1. Connect your GitHub repository to Render
2. Set environment variables in Render dashboard
3. Deploy with build command: `npm install`
4. Start command: `npm start`

### Environment Variables for Production
```env
NODE_ENV=production
PORT=10000
MONGODB_URI=your_production_mongodb_uri
JWT_SECRET=your_secure_jwt_secret
FRONTEND_URL=https://your-frontend-domain.com
```

## 🧪 Testing

```bash
# Run health check
curl http://localhost:5000/health

# Test authentication
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# Get queue status
curl http://localhost:5000/api/patients/queue-status
```

## 📈 Monitoring

- Health endpoint: `/health`
- Database stats: `/health/db`
- Real-time connection stats via Socket.IO
- Comprehensive error logging
- Performance metrics tracking

## 🛡️ Security Best Practices

- Change default passwords immediately
- Use strong JWT secrets (min 32 characters)
- Enable MongoDB Atlas network restrictions
- Regular security updates
- Monitor rate limiting logs
- Use HTTPS in production
- Regular database backups

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Submit pull request

## 📄 License

This project is licensed under the MIT License.

## 📞 Support

For support and questions:
- Create an issue on GitHub
- Check the API documentation
- Review the health endpoints for system status

---

**PulseQ Backend** - Making healthcare queues smarter and more efficient! 🏥✨