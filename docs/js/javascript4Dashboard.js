// ======================================
// 1. GET LOGIN INFORMATION
// ======================================

const token = localStorage.getItem('access_token');

let user = null;

try {

user = JSON.parse(localStorage.getItem('user') || 'null');

} catch (error) {

console.error('Unable to read saved user information:', error);

}


// ======================================
// 2. CHECK LOGIN STATUS
// ======================================

if (!token) {

window.location.href = 'track-Signin.html';

}


// ======================================
// 3. DISPLAY USER INFORMATION
// ======================================

if (user) {

const metadata = user.user_metadata || {};

const firstname = metadata.firstname || '';
const lastname = metadata.lastname || '';

const fullName = (firstname + ' ' + lastname).trim();

document.querySelector('#userName').textContent =
fullName || user.email || 'Welcome!';

document.querySelector('#profileName').textContent =
fullName || 'Not available';

document.querySelector('#profileEmail').textContent =
user.email || 'Not available';

document.querySelector('#profilePhone').textContent =
metadata.phone || 'Not available';

document.querySelector('#profileState').textContent =
metadata.state || 'Not available';

document.querySelector('#profileGender').textContent =
metadata.gender || 'Not available';

document.querySelector('#profileDob').textContent =
metadata.dob || 'Not available';

}


// ======================================
// 4. OPEN PROFILE MODAL
// ======================================

function showProfile() {

const modal = new bootstrap.Modal(
document.querySelector('#profileModal')
);

modal.show();

}


// ======================================
// 5. LOGOUT FUNCTION
// ======================================

function logout() {

localStorage.removeItem('access_token');

localStorage.removeItem('user');

window.location.href = 'track-Signin.html';

}


// ======================================
// 6. FORMAT MONEY IN NAIRA
// ======================================

function formatMoney(amount) {

return Number(amount || 0).toLocaleString(
'en-NG',
{
style: 'currency',
currency: 'NGN'
}
);

}


// ======================================
// 7. REUSABLE API REQUEST FUNCTION
// ======================================

async function apiRequest(url, options = {}) {

const response = await fetch(url, {

...options,

headers: {

'Authorization': 'Bearer ' + token,

...(options.body ? {
'Content-Type': 'application/json'
} : {}),

...options.headers

}

});


const data = await response.json();


if (!response.ok) {

throw new Error(
data.message || 'Something went wrong'
);

}


return data;

}


// ======================================
// 8. GET FINANCIAL SUMMARY
// ======================================

async function loadDashboard() {

try {

const data = await apiRequest(
'http://localhost:3000/api/transactions/summary'
);


document.querySelector('#balance').textContent =
formatMoney(data.balance);

document.querySelector('#totalIncome').textContent =
formatMoney(data.totalIncome);

document.querySelector('#totalExpenses').textContent =
formatMoney(data.totalExpenses);

document.querySelector('#monthlyIncome').textContent =
formatMoney(data.monthlyIncome);

document.querySelector('#monthlyExpenses').textContent =
formatMoney(data.monthlyExpenses);


document.querySelector('#dashboardMessage').textContent =
'Financial information retrieved successfully';


}

catch (error) {

document.querySelector('#dashboardMessage').textContent =
error.message;

console.error('Dashboard summary error:', error);

}

}


// ======================================
// 9. LOAD CATEGORIES
// ======================================

let categories = [];


async function loadCategories() {

const categoryList =
document.querySelector('#categoryList');


try {

const data = await apiRequest(
'http://localhost:3000/api/categories'
);


categories = data.categories || data.data || [];


displayCategories();


}

catch (error) {

categoryList.textContent = '';

const message = document.createElement('div');

message.className = 'alert alert-danger';

message.textContent = error.message;

categoryList.appendChild(message);

}

}


// ======================================
// 10. DISPLAY CATEGORIES
// ======================================

function displayCategories() {

const categoryList =
document.querySelector('#categoryList');


categoryList.innerHTML = '';


if (categories.length === 0) {

const message = document.createElement('div');

message.className = 'alert alert-info';

message.textContent =
'You have not created any categories yet.';

categoryList.appendChild(message);

return;

}


categories.forEach(category => {

const item = document.createElement('div');

item.className =
'category-item d-flex justify-content-between align-items-center flex-wrap gap-2';


const name = document.createElement('strong');

name.textContent = category.name;


const buttons = document.createElement('div');


const editButton = document.createElement('button');

editButton.className = 'btn btn-warning btn-sm me-2';

editButton.textContent = 'Edit';

editButton.addEventListener('click', () => {

openEditCategory(category.id, category.name);

});


const deleteButton = document.createElement('button');

deleteButton.className = 'btn btn-danger btn-sm';

deleteButton.textContent = 'Delete';

deleteButton.addEventListener('click', () => {

deleteCategory(category.id);

});


buttons.append(editButton, deleteButton);

item.append(name, buttons);

categoryList.appendChild(item);

});

}


// ======================================
// 11. SHOW CATEGORY MESSAGE
// ======================================

function showCategoryMessage(message, type) {

const box =
document.querySelector('#categoryMessage');


box.style.display = 'block';

box.className = 'alert alert-' + type;

box.textContent = message;

}


// ======================================
// 12. ADD NEW CATEGORY
// ======================================

document.querySelector('#categoryForm')
.addEventListener('submit', async function(event) {

event.preventDefault();


const name =
document.querySelector('#categoryName').value.trim();


if (!name) {

showCategoryMessage(
'Please enter a category name',
'danger'
);

return;

}


const submitButton =
document.querySelector('#categorySubmit');


submitButton.disabled = true;


try {

const data = await apiRequest(
'http://localhost:3000/api/categories',
{

method: 'POST',

body: JSON.stringify({

name: name

})

}
);


showCategoryMessage(
data.message || 'Category created successfully',
'success'
);


document.querySelector('#categoryForm').reset();


await loadCategories();

await loadDashboardMetrics();


}

catch (error) {

showCategoryMessage(
error.message,
'danger'
);

}

finally {

submitButton.disabled = false;

}

});


// ======================================
// 13. OPEN EDIT CATEGORY MODAL
// ======================================

function openEditCategory(id, name) {

document.querySelector('#editCategoryId').value = id;

document.querySelector('#editCategoryName').value = name;


const modal = new bootstrap.Modal(
document.querySelector('#editCategoryModal')
);

modal.show();

}


// ======================================
// 14. UPDATE CATEGORY
// ======================================

document.querySelector('#editCategoryForm')
.addEventListener('submit', async function(event) {

event.preventDefault();


const id =
document.querySelector('#editCategoryId').value;


const name =
document.querySelector('#editCategoryName').value.trim();


if (!name) {

alert('Please enter a category name');

return;

}


try {

const data = await apiRequest(
'http://localhost:3000/api/categories/' + encodeURIComponent(id),
{

method: 'PATCH',

body: JSON.stringify({

name: name

})

}
);


alert(
data.message || 'Category updated successfully'
);


const modalElement =
document.querySelector('#editCategoryModal');

const modalInstance =
bootstrap.Modal.getInstance(modalElement);

if (modalInstance) {

modalInstance.hide();

}


await loadCategories();

await loadDashboardMetrics();


}

catch (error) {

alert(error.message);

}

});


// ======================================
// 15. DELETE CATEGORY
// ======================================

async function deleteCategory(id) {

const confirmDelete = confirm(
'Are you sure you want to delete this category?'
);


if (!confirmDelete) {

return;

}


try {

const data = await apiRequest(
'http://localhost:3000/api/categories/' + encodeURIComponent(id),
{

method: 'DELETE'

}
);


showCategoryMessage(
data.message || 'Category deleted successfully',
'success'
);


await loadCategories();

await loadDashboardMetrics();


}

catch (error) {

showCategoryMessage(
error.message,
'danger'
);

}

}


// ======================================
// 16. GET MONTHLY EXPENSE STATISTICS
// ======================================

async function loadDashboardMetrics() {

try {

const data = await apiRequest(
'http://localhost:3000/api/transactions'
);


const transactions =
data.transactions || [];


const now = new Date();

const currentMonth =
String(now.getMonth() + 1).padStart(2, '0');

const currentYear =
now.getFullYear();

const monthPrefix =
currentYear + '-' + currentMonth;


// GET EXPENSES FOR CURRENT MONTH

const monthlyExpenses = transactions.filter(transaction => {

return transaction.type === 'expense' &&
transaction.transaction_date?.startsWith(monthPrefix);

});


// COUNT EXPENSES

document.querySelector('#expenseCount').textContent =
monthlyExpenses.length;


// CALCULATE SPENDING BY CATEGORY

const categoryTotals = {};


monthlyExpenses.forEach(transaction => {

const categoryId =
transaction.category_id || 'uncategorised';


categoryTotals[categoryId] =
(categoryTotals[categoryId] || 0) +
Number(transaction.amount);

});


// FIND BIGGEST SPENDING CATEGORY

let biggestCategoryName = 'N/A';

let biggestAmount = 0;


for (const categoryId in categoryTotals) {

const amount = categoryTotals[categoryId];


if (amount > biggestAmount) {

biggestAmount = amount;


const category = categories.find(item => {

return String(item.id) === String(categoryId);

});


biggestCategoryName =
category ? category.name : 'Uncategorised';

}

}


document.querySelector('#biggestCategory').textContent =
biggestCategoryName;


}

catch (error) {

console.error(
'Unable to load monthly statistics:',
error
);

}

}


// ======================================
// 17. LOAD ALL DASHBOARD INFORMATION
// ======================================

async function loadEverything() {

await loadCategories();


await Promise.all([

loadDashboard(),

loadDashboardMetrics()

]);

}


// ======================================
// 18. START DASHBOARD
// ======================================

if (token) {

loadEverything();

}
