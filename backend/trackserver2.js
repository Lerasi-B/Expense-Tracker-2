import express from 'express';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import cors from 'cors';

import supabase from './supabase.js';

import authRoutes from './authRoutes.js';
import categoryRoutes from './categoryRoutes.js';
import transactionRoutes from './transactionRoutes.js';


dotenv.config();

const app = express();
const PORT = 3000;


// ======================================
// MIDDLEWARE
// ======================================

app.use(express.json());
app.use(cors());


// ======================================
// VERIFY USER
// ======================================

const verifyUser = async (req, res, next) => {
    try {

        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith('Bearer ')) {
            return res.status(401).json({
                message: 'Access denied. Please login.'
            });
        }

        const token = authorization.split(' ')[1];

        const { data, error } = await supabase.auth.getUser(token);

        if (error || !data.user) {
            return res.status(401).json({
                message: 'Invalid or expired token'
            });
        }


        // STORE LOGGED-IN USER
        req.user = data.user;


        // CREATE SUPABASE CONNECTION USING USER TOKEN
        req.userSupabase = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_KEY,
            {
                global: {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            }
        );

        next();

    } catch (error) {

        return res.status(500).json({
            message: error.message
        });

    }
};


// ======================================
// HOME ROUTE
// ======================================

app.get('/', (req, res) => {
    res.send('Expense Tracker Backend is running');
});


// ======================================
// AUTHENTICATION ROUTES
// ======================================

app.use('/api/auth', authRoutes);


// ======================================
// PROTECTED ROUTES
// ======================================

app.use('/api/categories', verifyUser, categoryRoutes);

app.use('/api/transactions', verifyUser, transactionRoutes);


// ======================================
// INVALID ROUTE
// ======================================

app.use((req, res) => {
    res.status(404).json({
        message: 'Route not found'
    });
});


// ======================================
// START SERVER
// ======================================

app.listen(PORT, () => {
    console.log(`Expense Tracker server running on port ${PORT}`);
    });