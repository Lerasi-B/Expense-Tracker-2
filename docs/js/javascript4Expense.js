// ======================================
// 1. GET LOGIN INFORMATION
// ======================================

const token = localStorage.getItem('access_token');

if (!token) {
    window.location.href = 'track-Signin.html';
}

// ======================================
// 2. GET HTML ELEMENTS
// ======================================

const transactionForm = document.querySelector('#transactionForm');

const descriptionInput = document.querySelector('#description');
const amountInput = document.querySelector('#amount');
const typeInput = document.querySelector('#type');
const categoryInput = document.querySelector('#category_id');
const dateInput = document.querySelector('#transaction_date');
const receiptInput = document.querySelector('#receipt');

const messageBox = document.querySelector('#message');
const transactionList = document.querySelector('#transactionList');

const showCategoryFormButton =
    document.querySelector('#showCategoryForm');

const newCategoryForm =
    document.querySelector('#newCategoryForm');

const newCategoryName =
    document.querySelector('#newCategoryName');

const newCategoryType =
    document.querySelector('#newCategoryType');

const saveCategoryButton =
    document.querySelector('#saveCategory');

const cancelCategoryButton =
    document.querySelector('#cancelCategory');

const categoryMessage =
    document.querySelector('#categoryMessage');

// ======================================
// 3. API REQUEST FUNCTION
// ======================================

async function apiRequest(url, options = {}) {

    const isFormData = options.body instanceof FormData;

    const headers = {
        'Authorization': 'Bearer ' + token,
        ...options.headers
    };

    if (options.body && !isFormData) {
        headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, {
        ...options,
        headers
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || 'Something went wrong');
    }

    return data;
}

// ======================================
// 4. DISPLAY TRANSACTION MESSAGE
// ======================================

function showMessage(message, type) {

    messageBox.textContent = message;

    messageBox.style.color =
        type === 'success' ? 'green' : 'red';

}

// ======================================
// 5. FORMAT MONEY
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
// 6. SET TODAY'S DATE
// ======================================

const today = new Date();

const todayString =
    today.getFullYear() + '-' +
    String(today.getMonth() + 1).padStart(2, '0') + '-' +
    String(today.getDate()).padStart(2, '0');

dateInput.value = todayString;
dateInput.max = todayString;

// ======================================
// 7. VALIDATE RECEIPT
// ======================================

function validateReceipt(file) {

    if (!file) {
        return true;
    }

    const allowedTypes = [
        'image/jpeg',
        'image/png',
        'application/pdf'
    ];

    const maximumSize = 2 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
        showMessage(
            'Only JPG, PNG and PDF receipts are allowed.',
            'error'
        );

        return false;
    }

    if (file.size > maximumSize) {
        showMessage(
            'Receipt must not exceed 2 MB.',
            'error'
        );

        return false;
    }

    return true;
}

// ======================================
// 8. LOAD CATEGORIES
// ======================================

let categories = [];

async function loadCategories(selectedCategoryId = null) {

    try {

        const data = await apiRequest(
            'http://localhost:3000/api/categories'
        );

        categories = data.categories || [];

        const selectedType = typeInput.value;

        categoryInput.innerHTML =
            '<option value="">Select category</option>';

        const filteredCategories = categories.filter(category => {
            return category.type === selectedType;
        });

        filteredCategories.forEach(category => {

            const option = document.createElement('option');

            option.value = category.id;
            option.textContent = category.name;

            categoryInput.appendChild(option);

        });

        if (selectedCategoryId !== null) {
            categoryInput.value = String(selectedCategoryId);
        }

    } catch (error) {

        showMessage(
            'Unable to load categories: ' + error.message,
            'error'
        );

    }

}

// ======================================
// 9. CHANGE CATEGORY WHEN TYPE CHANGES
// ======================================

typeInput.addEventListener('change', function() {

    loadCategories();

    categoryInput.value = '';

});

// ======================================
// 10. SHOW AND HIDE CATEGORY FORM
// ======================================

showCategoryFormButton.addEventListener('click', function() {

    newCategoryForm.classList.remove('d-none');

    newCategoryName.focus();

});

cancelCategoryButton.addEventListener('click', function() {

    newCategoryForm.classList.add('d-none');

    newCategoryName.value = '';

    newCategoryType.value = '';

    categoryMessage.textContent = '';

});

// ======================================
// 11. SAVE NEW CATEGORY
// ======================================

saveCategoryButton.addEventListener('click', async function() {

    const name = newCategoryName.value.trim();

    const type = newCategoryType.value;

    categoryMessage.textContent = '';

    if (!name) {

        categoryMessage.textContent =
            'Please enter a category name.';

        categoryMessage.style.color = 'red';

        return;
    }

    if (!['income', 'expense'].includes(type)) {

        categoryMessage.textContent =
            'Please select a category type.';

        categoryMessage.style.color = 'red';

        return;
    }

    saveCategoryButton.disabled = true;

    saveCategoryButton.textContent = 'Saving...';

    try {

        const data = await apiRequest(
            'http://localhost:3000/api/categories',
            {
                method: 'POST',

                body: JSON.stringify({
                    name: name,
                    type: type
                })
            }
        );

        await loadCategories();

        typeInput.value = type;

        await loadCategories(data.category.id);

        categoryMessage.textContent =
            data.message || 'Category created successfully!';

        categoryMessage.style.color = 'green';

        newCategoryName.value = '';

        newCategoryType.value = '';

        setTimeout(function() {

            newCategoryForm.classList.add('d-none');

            categoryMessage.textContent = '';

        }, 1500);

    } catch (error) {

        categoryMessage.textContent = error.message;

        categoryMessage.style.color = 'red';

    } finally {

        saveCategoryButton.disabled = false;

        saveCategoryButton.textContent = 'Save Category';

    }

});

// ======================================
// 12. ADD TRANSACTION WITH RECEIPT
// ======================================

transactionForm.addEventListener('submit', async function(event) {

    event.preventDefault();

    showMessage('', 'success');

    const description = descriptionInput.value.trim();

    const amount = Number(amountInput.value);

    const type = typeInput.value;

    const category_id = categoryInput.value;

    const transaction_date = dateInput.value;

    const receipt = receiptInput.files[0];

    if (!description) {

        showMessage('Please enter a description.', 'error');

        return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {

        showMessage(
            'Please enter an amount greater than zero.',
            'error'
        );

        return;
    }

    if (!['income', 'expense'].includes(type)) {

        showMessage(
            'Please select a transaction type.',
            'error'
        );

        return;
    }

    if (type === 'expense' && !category_id) {

        showMessage(
            'Please select a category for this expense.',
            'error'
        );

        return;
    }

    if (!transaction_date) {

        showMessage(
            'Please select a transaction date.',
            'error'
        );

        return;
    }

    if (!validateReceipt(receipt)) {
        return;
    }

    const submitButton =
        transactionForm.querySelector('button[type="submit"]');

    submitButton.disabled = true;

    submitButton.textContent = 'Saving...';

    try {

        const formData = new FormData();

        formData.append('description', description);

        formData.append('amount', amount);

        formData.append('category_id', category_id || '');

        formData.append('type', type);

        formData.append('transaction_date', transaction_date);

        if (receipt) {
            formData.append('receipt', receipt);
        }

        const data = await apiRequest(
            'http://localhost:3000/api/transactions',
            {
                method: 'POST',
                body: formData
            }
        );

        showMessage(
            data.message || 'Transaction added successfully!',
            'success'
        );

        transactionForm.reset();

        dateInput.value = todayString;

        await loadCategories();

        await loadSummary();

        await loadTransactions();

    } catch (error) {

        showMessage(
            error.message || 'Unable to save transaction.',
            'error'
        );

        console.error('Transaction submission error:', error);

    } finally {

        submitButton.disabled = false;

        submitButton.textContent = 'Submit Transaction';

    }

});

// ======================================
// 13. LOAD FINANCIAL SUMMARY
// ======================================

async function loadSummary() {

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

    } catch (error) {

        showMessage(
            'Unable to load financial summary: ' + error.message,
            'error'
        );

        console.error('Summary loading error:', error);

    }

}

// ======================================
// 14. LOAD TRANSACTION HISTORY
// ======================================

async function loadTransactions() {

    try {

        const data = await apiRequest(
            'http://localhost:3000/api/transactions'
        );

        const transactions = data.transactions || [];

        transactionList.innerHTML = '';

        if (transactions.length === 0) {

            transactionList.textContent =
                'You have not added any transactions yet.';

            return;
        }

        transactions.forEach(transaction => {

            const item = document.createElement('div');

            item.className = 'transaction-item';

            const description = document.createElement('h3');

            description.textContent = transaction.description;

            const amount = document.createElement('p');

            amount.textContent = formatMoney(transaction.amount);

            amount.style.color =
                transaction.type === 'income' ? 'green' : 'red';

            const type = document.createElement('p');

            type.textContent = 'Type: ' + transaction.type;

            const date = document.createElement('p');

            date.textContent =
                'Date: ' + transaction.transaction_date;

            const category = document.createElement('p');

            const selectedCategory = categories.find(category => {

                return String(category.id) ===
                    String(transaction.category_id);

            });

            category.textContent =
                'Category: ' +
                (selectedCategory ? selectedCategory.name : 'Uncategorised');

            item.append(
                description,
                amount,
                type,
                category,
                date
            );

            if (transaction.receipt_path) {

                const receiptStatus = document.createElement('p');

                receiptStatus.textContent = 'Receipt attached';

                receiptStatus.style.color = 'green';

                item.appendChild(receiptStatus);

            }

            transactionList.appendChild(item);

        });

    } catch (error) {

        transactionList.textContent =
            'Unable to load transactions: ' + error.message;

        console.error('Transaction history error:', error);

    }

}

// ======================================
// 15. START EXPENSE PAGE
// ======================================

async function startExpensePage() {

    await loadCategories();

    await loadSummary();

    await loadTransactions();

}

if (token) {

    startExpensePage();

}