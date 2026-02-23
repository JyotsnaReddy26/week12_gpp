// transform(clientOp, serverOp)
// serverOp has already been applied to the server document.
// We need to transform clientOp so it can be applied to the current server document.
const transform = (clientOp, serverOp) => {
    if (clientOp.type === 'insert' && serverOp.type === 'insert') {
        if (clientOp.position < serverOp.position) {
            return { ...clientOp };
        } else if (clientOp.position > serverOp.position) {
            return { ...clientOp, position: clientOp.position + serverOp.text.length };
        } else {
            // Tie breaker: serverOp happened "first" in the authoritative timeline,
            // so clientOp shifts right
            return { ...clientOp, position: clientOp.position + serverOp.text.length };
        }
    }

    if (clientOp.type === 'insert' && serverOp.type === 'delete') {
        if (clientOp.position <= serverOp.position) {
            return { ...clientOp };
        } else if (clientOp.position > serverOp.position + serverOp.length) {
            return { ...clientOp, position: clientOp.position - serverOp.length };
        } else {
            // clientOp inserted inside the deleted text. It shifts to the start of the deletion.
            return { ...clientOp, position: serverOp.position };
        }
    }

    if (clientOp.type === 'delete' && serverOp.type === 'insert') {
        if (clientOp.position + clientOp.length <= serverOp.position) {
            return { ...clientOp };
        } else if (clientOp.position >= serverOp.position) {
            return { ...clientOp, position: clientOp.position + serverOp.text.length };
        } else {
            // Deletion overlaps the insertion. To keep it simple in a single op,
            // we increase the deletion length to include the inserted text.
            // E.g., deleting 5 chars at pos 0, but someone inserted 2 chars at pos 2.
            // total new chars deleted = 5 + 2 = 7.
            return { ...clientOp, length: clientOp.length + serverOp.text.length };
        }
    }

    if (clientOp.type === 'delete' && serverOp.type === 'delete') {
        if (clientOp.position + clientOp.length <= serverOp.position) {
            // Client delete is entirely before server delete
            return { ...clientOp };
        } else if (clientOp.position >= serverOp.position + serverOp.length) {
            // Client delete is entirely after server delete
            return { ...clientOp, position: clientOp.position - serverOp.length };
        } else {
            // Overlap cases
            // If client delete is completely inside server delete, nothing left to delete
            if (clientOp.position >= serverOp.position && clientOp.position + clientOp.length <= serverOp.position + serverOp.length) {
                return null;
            }
            // If server delete is completely inside client delete
            if (serverOp.position >= clientOp.position && serverOp.position + serverOp.length <= clientOp.position + clientOp.length) {
                return { ...clientOp, length: clientOp.length - serverOp.length };
            }
            // Partial overlaps
            if (clientOp.position < serverOp.position) {
                // Client delete starts before, ends inside
                let newLen = serverOp.position - clientOp.position;
                return { ...clientOp, length: newLen };
            } else {
                // Client delete starts inside, ends after
                let newLen = (clientOp.position + clientOp.length) - (serverOp.position + serverOp.length);
                let newPos = serverOp.position;
                return { ...clientOp, position: newPos, length: newLen };
            }
        }
    }

    return { ...clientOp };
};

// Applies an operation to a document string
const apply = (docContent, op) => {
    if (op.type === 'insert') {
        return docContent.slice(0, op.position) + op.text + docContent.slice(op.position);
    } else if (op.type === 'delete') {
        return docContent.slice(0, op.position) + docContent.slice(op.position + op.length);
    }
    return docContent;
};

module.exports = {
    transform,
    apply,
};
