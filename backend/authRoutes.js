import express from 'express';
import supabase from './supabase.js';

const router = express.Router();


// ============================
// USER SIGNUP
// ============================

router.post('/signup', async (req, res) => {

try {

const {
firstname,
lastname,
gender,
phone,
state,
email,
dob,
password
} = req.body;


// CHECK REQUIRED FIELDS

if (!firstname || !lastname || !email || !password) {

return res.status(400).json({
message: 'Firstname, lastname, email and password are required'
});

}


// CREATE USER ACCOUNT

const { data, error } = await supabase.auth.signUp({

email,
password,

options: {

data: {
firstname: firstname.trim(),
lastname: lastname.trim(),
gender: gender || null,
phone: phone || null,
state: state || null,
dob: dob || null
}

}

});


// CHECK SUPABASE ERROR

if (error) {

return res.status(400).json({
message: error.message
});

}


// SEND RESPONSE

res.status(201).json({

message: 'Account created successfully',

user: data.user,

session: data.session

});


} catch (error) {

res.status(500).json({
message: error.message
});

}

});



// ============================
// USER LOGIN
// ============================

router.post('/login', async (req, res) => {

try {

const { email, password } = req.body;


// CHECK REQUIRED FIELDS

if (!email || !password) {

return res.status(400).json({
message: 'Email and password are required'
});

}


// LOGIN USER

const { data, error } = await supabase.auth.signInWithPassword({

email,
password

});


// CHECK SUPABASE ERROR

if (error) {

return res.status(400).json({
message: error.message
});

}


// SEND RESPONSE

res.status(200).json({

message: 'Login successful',

user: data.user,

session: data.session

});


} catch (error) {

res.status(500).json({
message: error.message
});

}

});


export default router;