const db = require('../../config/db');

/**
 * Get all results
 */
const getAllResults = async (page = 1, limit = 10, filters = {}) => {
    const offset = (page - 1) * limit;
    const conditions = [];
    const values = [];
    let paramCount = 1;

    if (filters.userId) {
        conditions.push(`user_id = $${paramCount}`);
        values.push(filters.userId);
        paramCount++;
    }

    if (filters.examName) {
        conditions.push(`exam_name ILIKE $${paramCount}`);
        values.push(`%${filters.examName}%`);
        paramCount++;
    }

    if (filters.examCode) {
        conditions.push(`exam_code ILIKE $${paramCount}`);
        values.push(`%${filters.examCode}%`);
        paramCount++;
    }

    if (filters.semester) {
        // Assuming semester might be part of exam_name or we add a semester column later
        // For now, we'll search exam_name for semester
        conditions.push(`exam_name ILIKE $${paramCount}`);
        values.push(`%${filters.semester}%`);
        paramCount++;
    }

    if (filters.status) {
        conditions.push(`status = $${paramCount}`);
        values.push(filters.status);
        paramCount++;
    }

    let query = `
    SELECT r.id, r.user_id, r.exam_name, r.score, r.total_marks, 
           r.percentage, r.status, r.remarks, r.published_at, r.created_at,
           u.name as user_name, u.email as user_email
    FROM results r
    LEFT JOIN users u ON r.user_id = u.id
  `;

    if (conditions.length > 0) {
        query += ` WHERE ${conditions.join(' AND ')}`;
    }

    query += ` ORDER BY r.created_at DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(limit, offset);

    const result = await db.query(query, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM results r';
    const countValues = conditions.length > 0 ? values.slice(0, -2) : [];
    if (conditions.length > 0) {
        countQuery += ` WHERE ${conditions.join(' AND ')}`;
    }
    const countResult = await db.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count, 10);

    return {
        results: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};

/**
 * Get result by ID
 */
const getResultById = async (id) => {
    const result = await db.query(
        `SELECT r.id, r.user_id, r.exam_name, r.score, r.total_marks, 
            r.percentage, r.status, r.remarks, r.published_at, r.created_at,
            u.name as user_name, u.email as user_email
     FROM results r
     LEFT JOIN users u ON r.user_id = u.id
     WHERE r.id = $1`,
        [id]
    );

    if (result.rows.length === 0) {
        const error = new Error('Result not found');
        error.statusCode = 404;
        throw error;
    }

    return result.rows[0];
};

/**
 * Get results by user ID
 */
const getResultsByUserId = async (userId, page = 1, limit = 10) => {
    return getAllResults(page, limit, { userId });
};

/**
 * Create result
 */
const createResult = async (resultData) => {
    const { user_id, exam_name, score, total_marks, remarks, status = 'pending' } = resultData;

    // Calculate percentage
    const percentage = (score / total_marks) * 100;

    const result = await db.query(
        `INSERT INTO results (user_id, exam_name, score, total_marks, percentage, status, remarks, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
     RETURNING id, user_id, exam_name, score, total_marks, percentage, status, remarks, created_at`,
        [user_id, exam_name, score, total_marks, percentage, status, remarks]
    );

    return result.rows[0];
};

/**
 * Update result
 */
const updateResult = async (id, updateData) => {
    const { exam_name, score, total_marks, remarks, status } = updateData;
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (exam_name !== undefined) {
        fields.push(`exam_name = $${paramCount}`);
        values.push(exam_name);
        paramCount++;
    }

    if (score !== undefined) {
        fields.push(`score = $${paramCount}`);
        values.push(score);
        paramCount++;
    }

    if (total_marks !== undefined) {
        fields.push(`total_marks = $${paramCount}`);
        values.push(total_marks);
        paramCount++;
    }

    // Recalculate percentage if score or total_marks changed
    if (score !== undefined || total_marks !== undefined) {
        const currentResult = await getResultById(id);
        const newScore = score !== undefined ? score : currentResult.score;
        const newTotalMarks = total_marks !== undefined ? total_marks : currentResult.total_marks;
        const percentage = (newScore / newTotalMarks) * 100;
        fields.push(`percentage = $${paramCount}`);
        values.push(percentage);
        paramCount++;
    }

    if (remarks !== undefined) {
        fields.push(`remarks = $${paramCount}`);
        values.push(remarks);
        paramCount++;
    }

    if (status !== undefined) {
        fields.push(`status = $${paramCount}`);
        values.push(status);
        paramCount++;

        // Set published_at when status changes to published
        if (status === 'published') {
            fields.push(`published_at = NOW()`);
        }
    }

    if (fields.length === 0) {
        const error = new Error('No fields to update');
        error.statusCode = 400;
        throw error;
    }

    values.push(id);

    const result = await db.query(
        `UPDATE results SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${paramCount}
     RETURNING id, user_id, exam_name, score, total_marks, percentage, status, remarks, published_at, created_at, updated_at`,
        values
    );

    if (result.rows.length === 0) {
        const error = new Error('Result not found');
        error.statusCode = 404;
        throw error;
    }

    return result.rows[0];
};

/**
 * Delete result
 */
const deleteResult = async (id) => {
    const result = await db.query(
        'DELETE FROM results WHERE id = $1 RETURNING id',
        [id]
    );

    if (result.rows.length === 0) {
        const error = new Error('Result not found');
        error.statusCode = 404;
        throw error;
    }

    return { message: 'Result deleted successfully' };
};

/**
 * Publish result
 */
const publishResult = async (id) => {
    return updateResult(id, { status: 'published' });
};

module.exports = {
    getAllResults,
    getResultById,
    getResultsByUserId,
    createResult,
    updateResult,
    deleteResult,
    publishResult,
};
