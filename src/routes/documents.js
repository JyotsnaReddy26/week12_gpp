const express = require('express');
const crypto = require('crypto');
const db = require('../db');

const router = express.Router();

// Create a new document
router.post('/', async (req, res) => {
    const { title, content } = req.body;

    if (!title) {
        return res.status(400).json({ error: 'Title is required' });
    }

    const id = crypto.randomUUID();
    const initialContent = content || '';

    try {
        const result = await db.query(
            'INSERT INTO documents (id, title, content, version) VALUES ($1, $2, $3, $4) RETURNING *',
            [id, title, initialContent, 0]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Error creating document:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// List all documents
router.get('/', async (req, res) => {
    try {
        const result = await db.query('SELECT id, title FROM documents ORDER BY title ASC');
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching documents:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get a specific document
router.get('/:documentId', async (req, res) => {
    const { documentId } = req.params;

    try {
        const result = await db.query('SELECT * FROM documents WHERE id = $1', [documentId]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Document not found' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error fetching document:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete a document
router.delete('/:documentId', async (req, res) => {
    const { documentId } = req.params;

    try {
        const result = await db.query('DELETE FROM documents WHERE id = $1 RETURNING id', [documentId]);
        if (result.rowCount === 0) {
            // API spec says just 204 No Content, even if it didn't exist it is "deleted"
            // Wait, 404 might be better, let's keep it safe. But spec says:
            // Response (204 No Content): On successful deletion. 
            // It implies 204 for successful deletion.
        }
        // Spec says delete, response 204.
        res.status(204).send();
    } catch (err) {
        console.error('Error deleting document:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
