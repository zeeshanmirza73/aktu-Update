const bcrypt = require('bcryptjs');
const db = require('../../config/db');

/**
 * Get all users
 */
const getAllUsers = async (page = 1, limit = 10) => {
    const offset = (page - 1) * limit;

    const result = await db.query(
        `SELECT id, name, email, role, created_at
     FROM users
     ORDER BY created_at DESC
     LIMIT $1 OFFSET $2`,
        [limit, offset]
    );

    const countResult = await db.query('SELECT COUNT(*) FROM users');
    const total = parseInt(countResult.rows[0].count, 10);

    return {
        users: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};

/**
 * Get user by ID
 */
const getUserById = async (id) => {
    const result = await db.query(
        'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
        [id]
    );

    if (result.rows.length === 0) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
    }

    return result.rows[0];
};

/**
 * Update user
 */
const updateUser = async (id, updateData) => {
    const { name, email, role } = updateData;
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (name) {
        fields.push(`name = $${paramCount}`);
        values.push(name);
        paramCount++;
    }

    if (email) {
        fields.push(`email = $${paramCount}`);
        values.push(email);
        paramCount++;
    }

    if (role) {
        fields.push(`role = $${paramCount}`);
        values.push(role);
        paramCount++;
    }

    if (fields.length === 0) {
        const error = new Error('No fields to update');
        error.statusCode = 400;
        throw error;
    }

    values.push(id);

    const result = await db.query(
        `UPDATE users SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${paramCount}
     RETURNING id, name, email, role, created_at, updated_at`,
        values
    );

    if (result.rows.length === 0) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
    }

    return result.rows[0];
};

/**
 * Delete user
 */
const deleteUser = async (id) => {
    const result = await db.query(
        'DELETE FROM users WHERE id = $1 RETURNING id',
        [id]
    );

    if (result.rows.length === 0) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
    }

    return { message: 'User deleted successfully' };
};

/**
 * Change user password
 */
const changePassword = async (userId, currentPassword, newPassword) => {
    // Get user with password
    const result = await db.query(
        'SELECT id, password FROM users WHERE id = $1',
        [userId]
    );

    if (result.rows.length === 0) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
    }

    const user = result.rows[0];

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);

    if (!isMatch) {
        const error = new Error('Current password is incorrect');
        error.statusCode = 400;
        throw error;
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Update password
    await db.query(
        'UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2',
        [hashedPassword, userId]
    );

    return { message: 'Password changed successfully' };
};

module.exports = {
    getAllUsers,
    getUserById,
    updateUser,
    deleteUser,
    changePassword,
};
