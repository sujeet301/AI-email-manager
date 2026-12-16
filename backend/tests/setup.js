process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://placeholder/test';
process.env.JWT_ACCESS_SECRET = 'a'.repeat(40);
process.env.JWT_REFRESH_SECRET = 'b'.repeat(40);
process.env.TOKEN_ENCRYPTION_KEY = 'c'.repeat(64);
process.env.QUEUE_MODE = 'inline';
process.env.ENABLE_SCHEDULER = 'false';
