import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// LOAD ENVIRONMENT VARIABLES
dotenv.config();

// CREATE SUPABASE CONNECTION
const supabase = createClient(
process.env.SUPABASE_URL,
process.env.SUPABASE_KEY
);

// EXPORT SUPABASE CONNECTION
export default supabase;