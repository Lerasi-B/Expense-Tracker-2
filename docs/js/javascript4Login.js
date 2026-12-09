// GET THE LOGIN FORM
const loginForm = document.getElementById('loginForm');

// GET THE MESSAGE ELEMENT
const loginMessage = document.getElementById('loginMessage');

// LISTEN FOR FORM SUBMISSION
loginForm.addEventListener('submit', async (event) => {

    // PREVENT PAGE RELOAD
    event.preventDefault();

    // GET EMAIL AND PASSWORD
    const email = document.getElementById('email').value.trim();

    const password = document.getElementById('password').value;

    // CHECK THAT BOTH FIELDS ARE FILLED
    if (!email || !password) {

        loginMessage.textContent = 'Please enter your email and password';

        loginMessage.style.color = 'red';

        return;
    }

    try {

        // SEND LOGIN DETAILS TO THE BACKEND
        const response = await fetch('http://localhost:3000/api/auth/login', {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                email: email,
                password: password
            })

        });

        // CONVERT RESPONSE TO JSON
        const data = await response.json();

        // CHECK IF LOGIN FAILED
        if (!response.ok) {

            loginMessage.textContent = data.message || 'Login failed';

            loginMessage.style.color = 'red';

            return;
        }

        // SAVE ACCESS TOKEN
        const accessToken = data.session?.access_token || data.access_token;

        if (!accessToken) {

            loginMessage.textContent = 'Login succeeded, but no access token was returned';

            loginMessage.style.color = 'red';

            return;
        }

        // SAVE LOGIN INFORMATION
        localStorage.setItem('access_token', accessToken);

        localStorage.setItem('user', JSON.stringify(data.user));

        // DISPLAY SUCCESS MESSAGE
        loginMessage.textContent = 'Login successful! Redirecting...';

        loginMessage.style.color = 'green';

        // REDIRECT TO DASHBOARD
        setTimeout(() => {

            window.location.href = 'track-dashboard.html';

        }, 1000);

    } catch (error) {

        // HANDLE NETWORK OR SERVER ERRORS
        console.error(error);

        loginMessage.textContent = 'Unable to connect to the server';

        loginMessage.style.color = 'red';

    }

});