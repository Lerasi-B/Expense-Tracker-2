// GET THE SIGNUP FORM
const signupForm = document.getElementById('signupForm');

// GET MESSAGE ELEMENT
const message = document.getElementById('message');

// GET SUBMIT BUTTON
const signupButton = document.getElementById('signupButton');


// LISTEN FOR FORM SUBMISSION
signupForm.addEventListener('submit', async (event) => {

event.preventDefault();

// GET FORM VALUES
const firstname = document.getElementById('firstname').value.trim();
const lastname = document.getElementById('lastname').value.trim();
const gender = document.querySelector('input[name="gender"]:checked')?.value;
const phone = document.getElementById('phone').value.trim();
const state = document.getElementById('state').value.trim();
const email = document.getElementById('email').value.trim();
const dob = document.getElementById('dob').value;
const password = document.getElementById('password').value;

// DISPLAY LOADING MESSAGE
message.textContent = 'Creating your account...';
message.style.color = 'blue';

signupButton.disabled = true;

try {

// SEND DETAILS TO BACKEND
const response = await fetch('http://localhost:3000/api/auth/signup', {

method: 'POST',

headers: {
'Content-Type': 'application/json'
},

body: JSON.stringify({
firstname,
lastname,
gender,
phone,
state,
email,
dob,
password
})

});

const data = await response.json();

// CHECK RESPONSE
if (!response.ok) {

message.textContent = data.message || 'Registration failed';
message.style.color = 'red';

return;
}

// SUCCESS MESSAGE
message.textContent = 'Account created successfully!';
message.style.color = 'green';

// CLEAR FORM AFTER SUCCESS
signupForm.reset();

} catch (error) {

console.error(error);

message.textContent = 'Unable to connect to the server';
message.style.color = 'red';

} finally {

signupButton.disabled = false;
signupButton.textContent = 'Submit';

}

});
