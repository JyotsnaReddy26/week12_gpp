const http = require('http');
const app = require('./app');
const { initDB } = require('./db');
const setupWebSocket = require('./ws/server');

const startServer = async () => {
    await initDB();

    const PORT = process.env.APP_PORT || 8080;
    const server = http.createServer(app);

    setupWebSocket(server);

    server.listen(PORT, () => {
        console.log(`Server listening on port ${PORT}`);
    });
};

startServer();
