const db = require('../../config/db');

/**
 * Get all notices
 */
const getAllNotices = async (page = 1, limit = 10, isActive = null) => {
    const offset = (page - 1) * limit;
    let query = `
    SELECT id, title, content, is_active, priority, created_at, updated_at
    FROM notices
  `;
    const values = [];
    let paramCount = 1;

    if (isActive !== null) {
        query += ` WHERE is_active = $${paramCount}`;
        values.push(isActive);
        paramCount++;
    }

    query += ` ORDER BY priority DESC, created_at DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(limit, offset);

    const result = await db.query(query, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM notices';
    const countValues = [];
    if (isActive !== null) {
        countQuery += ' WHERE is_active = $1';
        countValues.push(isActive);
    }
    const countResult = await db.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count, 10);

    return {
        notices: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};

/**
 * Get notice by ID
 */
const getNoticeById = async (id) => {
    const result = await db.query(
        'SELECT id, title, content, is_active, priority, created_at, updated_at FROM notices WHERE id = $1',
        [id]
    );

    if (result.rows.length === 0) {
        const error = new Error('Notice not found');
        error.statusCode = 404;
        throw error;
    }

    return result.rows[0];
};

/**
 * Create notice
 */
const createNotice = async (noticeData) => {
    const { title, content, is_active = true, priority = 0 } = noticeData;

    const result = await db.query(
        `INSERT INTO notices (title, content, is_active, priority, created_at)
     VALUES ($1, $2, $3, $4, NOW())
     RETURNING id, title, content, is_active, priority, created_at`,
        [title, content, is_active, priority]
    );

    return result.rows[0];
};

/**
 * Update notice
 */
const updateNotice = async (id, updateData) => {
    const { title, content, is_active, priority } = updateData;
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (title !== undefined) {
        fields.push(`title = $${paramCount}`);
        values.push(title);
        paramCount++;
    }

    if (content !== undefined) {
        fields.push(`content = $${paramCount}`);
        values.push(content);
        paramCount++;
    }

    if (is_active !== undefined) {
        fields.push(`is_active = $${paramCount}`);
        values.push(is_active);
        paramCount++;
    }

    if (priority !== undefined) {
        fields.push(`priority = $${paramCount}`);
        values.push(priority);
        paramCount++;
    }

    if (fields.length === 0) {
        const error = new Error('No fields to update');
        error.statusCode = 400;
        throw error;
    }

    values.push(id);

    const result = await db.query(
        `UPDATE notices SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${paramCount}
     RETURNING id, title, content, is_active, priority, created_at, updated_at`,
        values
    );

    if (result.rows.length === 0) {
        const error = new Error('Notice not found');
        error.statusCode = 404;
        throw error;
    }

    return result.rows[0];
};

/**
 * Delete notice
 */
const deleteNotice = async (id) => {
    const result = await db.query(
        'DELETE FROM notices WHERE id = $1 RETURNING id',
        [id]
    );

    if (result.rows.length === 0) {
        const error = new Error('Notice not found');
        error.statusCode = 404;
        throw error;
    }

    return { message: 'Notice deleted successfully' };
};

module.exports = {
    getAllNotices,
    getNoticeById,
    createNotice,
    updateNotice,
    deleteNotice,
};
