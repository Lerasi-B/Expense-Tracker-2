import express from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';

const router = express.Router();

const BUCKET_NAME = 'transaction-receipts';
const MAX_FILE_SIZE = 2 * 1024 * 1024;

const allowedMimeTypes = [
'image/jpeg',
'image/png',
'application/pdf'
];

// ==================================
// MULTER RECEIPT UPLOAD CONFIGURATION
// ==================================

const storage = multer.memoryStorage();

const upload = multer({

storage,
limits: {
    fileSize: MAX_FILE_SIZE
},
fileFilter: (req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
        return callback(
            new Error('Only JPG, PNG and PDF receipts are allowed.')
        );
    }
    callback(null, true);
}

});

// HANDLE FILE UPLOAD ERRORS

function handleReceiptUpload(req, res, next) {

upload.single('receipt')(req, res, (error) => {
    if (error) {
        return res.status(400).json({
            message: error.code === 'LIMIT_FILE_SIZE'
                ? 'Receipt must not exceed 2 MB.'
                : error.message
        });
    }
    next();
});

}

// ==================================
// DATE VALIDATION FUNCTION
// ==================================

function isValidTransactionDate(date) {

if (typeof date !== 'string') {
    return false;
}
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
}
const [year, month, day] = date.split('-').map(Number);
const parsedDate = new Date(Date.UTC(year, month - 1, day));
if (
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day
) {
    return false;
}
const today = new Date();
const todayString =
    today.getFullYear() + '-' +
    String(today.getMonth() + 1).padStart(2, '0') + '-' +
    String(today.getDate()).padStart(2, '0');
return date <= todayString;

}

// ==================================
// ADD INCOME OR EXPENSE
// POST /api/transactions
// ==================================

router.post('/', handleReceiptUpload, async (req, res) => {

let uploadedReceiptPath = null;
try {
    const {
        description,
        amount,
        category_id,
        type,
        transaction_date
    } = req.body;
    if (description === undefined || amount === undefined || !type) {
        return res.status(400).json({
            message: 'Description, amount and type are required'
        });
    }
    if (typeof description !== 'string' || !description.trim()) {
        return res.status(400).json({
            message: 'Description cannot be empty'
        });
    }
    if (description.trim().length > 100) {
        return res.status(400).json({
            message: 'Description cannot exceed 100 characters'
        });
    }
    if (!['income', 'expense'].includes(type)) {
        return res.status(400).json({
            message: 'Type must be income or expense'
        });
    }
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
        return res.status(400).json({
            message: 'Amount must be greater than zero'
        });
    }
    if (type === 'expense' && !category_id) {
        return res.status(400).json({
            message: 'Please select a category for this expense'
        });
    }
    // VALIDATE CATEGORY
    if (category_id) {
        const { data: category, error: categoryError } =
            await req.userSupabase
                .from('categories')
                .select('id')
                .eq('id', category_id)
                .eq('user_id', req.user.id)
                .maybeSingle();
        if (categoryError) {
            return res.status(400).json({
                message: categoryError.message
            });
        }
        if (!category) {
            return res.status(400).json({
                message: 'Invalid category selected'
            });
        }
    }
    // GET DEFAULT DATE
    const today = new Date();
    const defaultDate =
        today.getFullYear() + '-' +
        String(today.getMonth() + 1).padStart(2, '0') + '-' +
        String(today.getDate()).padStart(2, '0');
    const date = transaction_date || defaultDate;
    // VALIDATE DATE
    if (!isValidTransactionDate(date)) {
        return res.status(400).json({
            message: 'Please enter a valid date that is not in the future'
        });
    }
    // ==================================
    // UPLOAD RECEIPT IF PROVIDED
    // ==================================
    if (req.file) {
        const extension = {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'application/pdf': 'pdf'
        }[req.file.mimetype];
        const fileName = randomUUID() + '.' + extension;
        uploadedReceiptPath = req.user.id + '/' + fileName;
        const { error: uploadError } = await req.userSupabase
            .storage
            .from(BUCKET_NAME)
            .upload(uploadedReceiptPath, req.file.buffer, {
                contentType: req.file.mimetype,
                upsert: false
            });
        if (uploadError) {
            return res.status(400).json({
                message: 'Receipt upload failed: ' + uploadError.message
            });
        }
    }
    // ==================================
    // SAVE TRANSACTION
    // ==================================
    const { data, error } = await req.userSupabase
        .from('transactions')
        .insert({
            user_id: req.user.id,
            description: description.trim(),
            amount: Number(amount),
            category_id: category_id || null,
            type,
            transaction_date: date,
            receipt_path: uploadedReceiptPath
        })
        .select()
        .single();
    if (error) {
        // REMOVE UPLOADED RECEIPT IF DATABASE SAVE FAILS
        if (uploadedReceiptPath) {
            await req.userSupabase
                .storage
                .from(BUCKET_NAME)
                .remove([uploadedReceiptPath]);
        }
        return res.status(400).json({
            message: error.message
        });
    }
    res.status(201).json({
        message: `${type} added successfully`,
        transaction: data
    });
} catch (error) {
    // CLEAN UP RECEIPT IF AN UNEXPECTED ERROR OCCURS
    if (uploadedReceiptPath) {
        await req.userSupabase
            .storage
            .from(BUCKET_NAME)
            .remove([uploadedReceiptPath]);
    }
    res.status(500).json({
        message: error.message
    });
}

});

// ==================================
// GET ALL TRANSACTIONS WITH FILTERS
// GET /api/transactions
// ==================================

router.get('/', async (req, res) => {

try {
    const { category_id, month, type } = req.query;
    let query = req.userSupabase
        .from('transactions')
        .select('*')
        .eq('user_id', req.user.id);
    if (category_id) {
        query = query.eq('category_id', category_id);
    }
    if (type) {
        if (!['income', 'expense'].includes(type)) {
            return res.status(400).json({
                message: 'Type must be income or expense'
            });
        }
        query = query.eq('type', type);
    }
    if (month) {
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
            return res.status(400).json({
                message: 'Month must be in YYYY-MM format'
            });
        }
        const [year, monthNumber] = month.split('-').map(Number);
        const startDate = month + '-01';
        const lastDay = new Date(
            Date.UTC(year, monthNumber, 0)
        );
        const endDate =
            lastDay.getUTCFullYear() + '-' +
            String(lastDay.getUTCMonth() + 1).padStart(2, '0') + '-' +
            String(lastDay.getUTCDate()).padStart(2, '0');
        query = query
            .gte('transaction_date', startDate)
            .lte('transaction_date', endDate);
    }
    const { data, error } = await query
        .order('transaction_date', { ascending: false });
    if (error) {
        return res.status(400).json({
            message: error.message
        });
    }
    res.status(200).json({
        message: 'Transactions retrieved successfully',
        total: data.length,
        transactions: data
    });
} catch (error) {
    res.status(500).json({
        message: error.message
    });
}

});

// ==================================
// GET FINANCIAL SUMMARY
// GET /api/transactions/summary
// ==================================

router.get('/summary', async (req, res) => {

try {
    const { data, error } = await req.userSupabase
        .from('transactions')
        .select('amount, type, transaction_date')
        .eq('user_id', req.user.id);
    if (error) {
        return res.status(400).json({
            message: error.message
        });
    }
    const today = new Date();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    let totalIncome = 0;
    let totalExpenses = 0;
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    data.forEach(transaction => {
        const amount = Number(transaction.amount);
        const transactionDate = new Date(
            transaction.transaction_date + 'T00:00:00'
        );
        const isCurrentMonth =
            transactionDate.getMonth() === currentMonth &&
            transactionDate.getFullYear() === currentYear;
        if (transaction.type === 'income') {
            totalIncome += amount;
            if (isCurrentMonth) {
                monthlyIncome += amount;
            }
        }
        if (transaction.type === 'expense') {
            totalExpenses += amount;
            if (isCurrentMonth) {
                monthlyExpenses += amount;
            }
        }
    });
    res.status(200).json({
        message: 'Financial summary retrieved successfully',
        totalIncome,
        totalExpenses,
        balance: totalIncome - totalExpenses,
        monthlyIncome,
        monthlyExpenses
    });
} catch (error) {
    res.status(500).json({
        message: error.message
    });
}

});

// ==================================
// GET ONE TRANSACTION BY ID
// GET /api/transactions/:id
// ==================================

router.get('/:id', async (req, res) => {

try {
    const { data, error } = await req.userSupabase
        .from('transactions')
        .select('*')
        .eq('id', req.params.id)
        .eq('user_id', req.user.id)
        .maybeSingle();
    if (error) {
        return res.status(400).json({
            message: error.message
        });
    }
    if (!data) {
        return res.status(404).json({
            message: 'Transaction not found'
        });
    }
    res.status(200).json({
        message: 'Transaction retrieved successfully',
        transaction: data
    });
} catch (error) {
    res.status(500).json({
        message: error.message
    });
}

});

// ==================================
// UPDATE TRANSACTION
// PATCH /api/transactions/:id
// ==================================

router.patch('/:id', async (req, res) => {

try {
    const {
        description,
        amount,
        category_id,
        type,
        transaction_date
    } = req.body;
    const updates = {};
    if (description !== undefined) {
        if (typeof description !== 'string' || !description.trim()) {
            return res.status(400).json({
                message: 'Description cannot be empty'
            });
        }
        if (description.trim().length > 100) {
            return res.status(400).json({
                message: 'Description cannot exceed 100 characters'
            });
        }
        updates.description = description.trim();
    }
    if (amount !== undefined) {
        if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
            return res.status(400).json({
                message: 'Amount must be greater than zero'
            });
        }
        updates.amount = Number(amount);
    }
    if (type !== undefined) {
        if (!['income', 'expense'].includes(type)) {
            return res.status(400).json({
                message: 'Type must be income or expense'
            });
        }
        updates.type = type;
    }
    if (category_id !== undefined) {
        if (category_id !== null) {
            const { data: category, error: categoryError } =
                await req.userSupabase
                    .from('categories')
                    .select('id')
                    .eq('id', category_id)
                    .eq('user_id', req.user.id)
                    .maybeSingle();
            if (categoryError || !category) {
                return res.status(400).json({
                    message: categoryError?.message ||
                        'Invalid category selected'
                });
            }
        }
        updates.category_id = category_id;
    }
    if (transaction_date !== undefined) {
        if (!isValidTransactionDate(transaction_date)) {
            return res.status(400).json({
                message: 'Please enter a valid date that is not in the future'
            });
        }
        updates.transaction_date = transaction_date;
    }
    if (Object.keys(updates).length === 0) {
        return res.status(400).json({
            message: 'Provide at least one field to update'
        });
    }
    const { data, error } = await req.userSupabase
        .from('transactions')
        .update(updates)
        .eq('id', req.params.id)
        .eq('user_id', req.user.id)
        .select()
        .maybeSingle();
    if (error) {
        return res.status(400).json({
            message: error.message
        });
    }
    if (!data) {
        return res.status(404).json({
            message: 'Transaction not found'
        });
    }
    res.status(200).json({
        message: 'Transaction updated successfully',
        transaction: data
    });
} catch (error) {
    res.status(500).json({
        message: error.message
    });
}

});

// ==================================
// DELETE TRANSACTION
// DELETE /api/transactions/:id
// ==================================

router.delete('/:id', async (req, res) => {

try {
    const { data, error } = await req.userSupabase
        .from('transactions')
        .delete()
        .eq('id', req.params.id)
        .eq('user_id', req.user.id)
        .select()
        .maybeSingle();
    if (error) {
        return res.status(400).json({
            message: error.message
        });
    }
    if (!data) {
        return res.status(404).json({
            message: 'Transaction not found'
        });
    }
    // REMOVE RECEIPT FROM STORAGE WHEN TRANSACTION IS DELETED
    if (data.receipt_path) {
        const { error: storageError } = await req.userSupabase
            .storage
            .from(BUCKET_NAME)
            .remove([data.receipt_path]);
        if (storageError) {
            console.error(
                'Receipt cleanup failed:',
                storageError.message
            );
        }
    }
    res.status(200).json({
        message: 'Transaction deleted successfully',
        transaction: data
    });
} catch (error) {
    res.status(500).json({
        message: error.message
    });
}

});

export default router;