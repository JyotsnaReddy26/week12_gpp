const WebSocket = require('ws');
const { getSession, initializeSessionFromDB, removeClient, sessions } = require('../services/documentSessionStore');
const { transform, apply } = require('../ot/transform');
const db = require('../db');

function setupWebSocket(server) {
    const wss = new WebSocket.Server({ server, path: '/ws' });

    wss.on('connection', (ws) => {
        let currentDocumentId = null;
        let currentUserId = null;

        ws.on('message', async (messageData) => {
            let data;
            try {
                data = JSON.parse(messageData);
            } catch (err) {
                console.error('Invalid JSON message');
                return;
            }

            switch (data.type) {
                case 'JOIN': {
                    const { documentId, userId, username } = data;
                    currentDocumentId = documentId;
                    currentUserId = userId;

                    // Initialize session if needed
                    await initializeSessionFromDB(db, documentId);
                    const session = getSession(documentId);

                    // Add client
                    session.clients.set(userId, { userId, username, ws });

                    // Prepare users list (excluding joining client)
                    const usersList = [];
                    for (const [id, client] of session.clients.entries()) {
                        if (id !== userId) {
                            usersList.push({ userId: client.userId, username: client.username });
                        }
                    }

                    // Send INIT to joining client
                    ws.send(JSON.stringify({
                        type: 'INIT',
                        content: session.content,
                        version: session.version,
                        users: usersList,
                    }));

                    // Broadcast USER_JOINED
                    broadcast(documentId, {
                        type: 'USER_JOINED',
                        userId,
                        username,
                    }, userId);
                    break;
                }

                case 'OPERATION': {
                    if (!currentDocumentId || !currentUserId) return;
                    const { documentId, userId, operation, clientVersion } = data;
                    const session = getSession(documentId);
                    const clientInfo = session.clients.get(userId);

                    if (!clientInfo) return;

                    let transformedOp = { ...operation };

                    // OT Transform against history that occurred after clientVersion
                    if (clientVersion < session.version) {
                        const concurrentOps = session.history.filter(h => h.serverVersion > clientVersion);
                        for (const histOp of concurrentOps) {
                            if (!transformedOp) break; // op was nullified
                            transformedOp = transform(transformedOp, histOp.operation);
                        }
                    }

                    if (transformedOp) {
                        // Apply it
                        session.content = apply(session.content, transformedOp);
                        session.version += 1;

                        // Add to history
                        session.history.push({
                            operation: transformedOp,
                            clientVersion: clientVersion,
                            serverVersion: session.version,
                            userId: userId
                        });

                        // Keep history lean (e.g. keep last 1000 ops)
                        if (session.history.length > 1000) {
                            session.history.shift();
                        }

                        // Persist to DB asynchronously
                        persistDocument(documentId, session.content, session.version);

                        // Broadcast
                        broadcast(documentId, {
                            type: 'OPERATION',
                            userId,
                            username: clientInfo.username,
                            operation: transformedOp,
                            serverVersion: session.version
                        }, userId);
                    }
                    break;
                }

                case 'CURSOR': {
                    if (!currentDocumentId || !currentUserId) return;
                    const { documentId, userId, position } = data;
                    const session = getSession(documentId);
                    const clientInfo = session.clients.get(userId);

                    if (!clientInfo) return;

                    session.cursors.set(userId, position);

                    broadcast(documentId, {
                        type: 'CURSOR',
                        userId,
                        username: clientInfo.username,
                        position
                    }, userId);
                    break;
                }

                case 'LEAVE': {
                    handleDisconnect(currentDocumentId, currentUserId);
                    currentDocumentId = null;
                    currentUserId = null;
                    break;
                }
            }
        });

        ws.on('close', () => {
            handleDisconnect(currentDocumentId, currentUserId);
        });

        ws.on('error', (err) => {
            console.error('WebSocket Error:', err);
            handleDisconnect(currentDocumentId, currentUserId);
        });
    });
}

function broadcast(documentId, messageData, excludeUserId = null) {
    const session = sessions[documentId];
    if (!session) return;

    const messageStr = JSON.stringify(messageData);
    for (const [userId, client] of session.clients.entries()) {
        if (userId !== excludeUserId && client.ws.readyState === WebSocket.OPEN) {
            client.ws.send(messageStr);
        }
    }
}

function handleDisconnect(documentId, userId) {
    if (!documentId || !userId) return;
    const session = sessions[documentId];
    if (!session) return;

    const clientInfo = session.clients.get(userId);
    if (clientInfo) {
        const username = clientInfo.username;
        removeClient(documentId, userId);
        broadcast(documentId, {
            type: 'USER_LEFT',
            userId,
            username
        });
    }
}

// Simple async debounce persistence could be used, but direct DB query for now
async function persistDocument(id, content, version) {
    try {
        await db.query(
            'UPDATE documents SET content = $1, version = $2 WHERE id = $3',
            [content, version, id]
        );
    } catch (err) {
        console.error('Error persisting document:', err);
    }
}

module.exports = setupWebSocket;
