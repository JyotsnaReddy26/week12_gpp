const express = require('express');
const cors = require('cors');
const documentRoutes = require('./routes/documents');

const app = express();

app.use(cors());
app.use(express.json());

// Healthcheck endpoint
app.get('/health', (req, res) => {
    res.status(200).send('OK');
});

// Document REST API routes
app.use('/api/documents', documentRoutes);

module.exports = app;
