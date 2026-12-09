import express from 'express';

const router = express.Router();

// ======================================
// 1. ADD NEW CATEGORY
// ======================================

router.post('/', async (req, res) => {

    try {

        const { name, type } = req.body;

        if (typeof name !== 'string' || !name.trim()) {

            return res.status(400).json({
                message: 'Category name is required'
            });

        }

        if (!['income', 'expense'].includes(type)) {

            return res.status(400).json({
                message: 'Category type must be income or expense'
            });

        }

        const categoryName = name.trim();

        // CHECK IF CATEGORY ALREADY EXISTS

        const { data: existingCategories, error: checkError } =
            await req.userSupabase
                .from('categories')
                .select('name, type')
                .eq('user_id', req.user.id);

        if (checkError) {

            return res.status(400).json({
                message: checkError.message
            });

        }

        const duplicate = existingCategories.some(category => {

            return category.name.toLowerCase() ===
                categoryName.toLowerCase() &&
                category.type === type;

        });

        if (duplicate) {

            return res.status(409).json({
                message: 'This category already exists for this transaction type'
            });

        }

        // INSERT NEW CATEGORY

        const { data, error } = await req.userSupabase
            .from('categories')
            .insert({
                name: categoryName,
                type: type,
                user_id: req.user.id
            })
            .select()
            .single();

        if (error) {

            return res.status(400).json({
                message: error.message
            });

        }

        res.status(201).json({
            message: 'Category created successfully',
            category: data
        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

});

// ======================================
// 2. GET ALL CATEGORIES
// ======================================

router.get('/', async (req, res) => {

    try {

        const { data, error } = await req.userSupabase
            .from('categories')
            .select('*')
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false });

        if (error) {

            return res.status(400).json({
                message: error.message
            });

        }

        res.status(200).json({
            message: 'Categories retrieved successfully',
            categories: data
        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

});

// ======================================
// 3. UPDATE CATEGORY
// ======================================

router.patch('/:id', async (req, res) => {

    try {

        const { id } = req.params;

        const { name } = req.body;

        if (typeof name !== 'string' || !name.trim()) {

            return res.status(400).json({
                message: 'Category name is required'
            });

        }

        const categoryName = name.trim();

        const { data: existingCategories, error: checkError } =
            await req.userSupabase
                .from('categories')
                .select('id, name, type')
                .eq('user_id', req.user.id);

        if (checkError) {

            return res.status(400).json({
                message: checkError.message
            });

        }

        const currentCategory = existingCategories.find(category => {

            return String(category.id) === String(id);

        });

        if (!currentCategory) {

            return res.status(404).json({
                message: 'Category not found'
            });

        }

        const duplicate = existingCategories.some(category => {

            return String(category.id) !== String(id) &&
                category.name.toLowerCase() ===
                categoryName.toLowerCase() &&
                category.type === currentCategory.type;

        });

        if (duplicate) {

            return res.status(409).json({
                message: 'Another category already uses this name'
            });

        }

        const { data, error } = await req.userSupabase
            .from('categories')
            .update({
                name: categoryName
            })
            .eq('id', id)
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
                message: 'Category not found'
            });

        }

        res.status(200).json({
            message: 'Category updated successfully',
            category: data
        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

});

// ======================================
// 4. DELETE CATEGORY
// ======================================

router.delete('/:id', async (req, res) => {

    try {

        const { id } = req.params;

        const { data: existingTransaction, error: checkError } =
            await req.userSupabase
                .from('transactions')
                .select('id')
                .eq('category_id', id)
                .eq('user_id', req.user.id)
                .limit(1)
                .maybeSingle();

        if (checkError) {

            return res.status(400).json({
                message: checkError.message
            });

        }

        if (existingTransaction) {

            return res.status(409).json({
                message: 'This category cannot be deleted because it is being used by a transaction'
            });

        }

        const { data, error } = await req.userSupabase
            .from('categories')
            .delete()
            .eq('id', id)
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
                message: 'Category not found'
            });

        }

        res.status(200).json({
            message: 'Category deleted successfully'
        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

});

export default router;