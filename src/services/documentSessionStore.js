const sessions = {};

// Structure of a session:
// sessions[documentId] = {
//   documentId: string,
//   version: number,
//   content: string,
//   clients: Map<userId, { userId, username, ws }>,
//   cursors: Map<userId, position>,
//   history: Array of { operation, clientVersion, serverVersion, userId }
// }

const getSession = (documentId) => {
    if (!sessions[documentId]) {
        sessions[documentId] = {
            documentId,
            version: 0,
            content: '', // This should ideally be loaded from DB on first join
            clients: new Map(),
            cursors: new Map(),
            history: [],
        };
    }
    return sessions[documentId];
};

const initializeSessionFromDB = async (db, documentId) => {
    if (!sessions[documentId] || sessions[documentId].version === 0 && sessions[documentId].content === '') {
        const result = await db.query('SELECT * FROM documents WHERE id = $1', [documentId]);
        if (result.rows.length > 0) {
            const doc = result.rows[0];
            const session = getSession(documentId);
            session.version = doc.version;
            session.content = doc.content;
        }
    }
    return getSession(documentId);
};

const removeClient = (documentId, userId) => {
    const session = sessions[documentId];
    if (session) {
        session.clients.delete(userId);
        session.cursors.delete(userId);
        // Cleanup empty sessions eventually? Yes, possibly.
        if (session.clients.size === 0) {
            // We could persist immediately and delete, but it's fine taking a lazy approach.
            // delete sessions[documentId];
        }
        return true;
    }
    return false;
};

module.exports = {
    getSession,
    initializeSessionFromDB,
    removeClient,
    // expose raw store for testing/debugging if needed
    sessions,
};
