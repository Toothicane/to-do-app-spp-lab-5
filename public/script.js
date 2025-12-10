let allTasks = [];
let currentFilter = 'all';
let authMode = 'login';

const authPage = document.getElementById('auth-page');
const tasksPage = document.getElementById('tasks-page');
const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const switchModeLink = document.getElementById('switch-mode');
const authError = document.getElementById('auth-error');
const logoutBtn = document.getElementById('logout-btn');

async function graphqlFetch(query, variables = {}) {
    const res = await fetch('/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ query, variables })
    });
  
    const data = await res.json();
    if (data.errors) throw new Error(data.errors.map(e => e.message).join('\n'));
    return data.data;
  }

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    authError.textContent = '';
    const authSuccess = document.getElementById('auth-success');
    authSuccess.textContent = '';

    const formData = new FormData(authForm);
    const login = formData.get('login');
    const password = formData.get('password');

    try {
        if (authMode === 'register') {
        await graphqlFetch(`
            mutation($login: String!, $password: String!) {
            register(login: $login, password: $password)
            }
        `, { login, password });

        authSuccess.textContent = 'Registration successful! You can now log in.';
        authForm.reset();
        } else {
        await graphqlFetch(`
            mutation($login: String!, $password: String!) {
            login(login: $login, password: $password)
            }
        `, { login, password });

        authForm.reset();
        authPage.style.display = 'none';
        tasksPage.style.display = 'block';
        loadTasks();
        }

    } catch (err) {
        authError.textContent = err.message;
    }
});

switchModeLink.addEventListener('click', (e) => {
    e.preventDefault();
    if (authMode === 'login') {
        authMode = 'register';
        authTitle.textContent = 'Register';
        switchModeLink.textContent = 'Login';
        document.getElementById('switch-text').firstChild.textContent = "Already have an account? ";
    } else {
        authMode = 'login';
        authTitle.textContent = 'Login';
        switchModeLink.textContent = 'Register';
        document.getElementById('switch-text').firstChild.textContent = "Don't have an account? ";
    }
    authError.textContent = '';
});

if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        try {
            await graphqlFetch(`mutation { logout }`);
        } catch (err) {
            console.error('Logout error:', err);
        }
        tasksPage.style.display = 'none';
        authPage.style.display = 'flex';
        authForm.reset();
    });
}

async function loadTasks() {
    try {
      const data = await graphqlFetch(`query { tasks { id title done dueDate file } }`);
      allTasks = data.tasks;
      renderTasks();
    } catch (err) {
      console.error('Load tasks error:', err);
    }
}

document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        currentFilter = btn.dataset.filter;
        renderTasks();
    });
});

function getFilteredTasks() {
    if (currentFilter === 'all') return allTasks;
    if (currentFilter === 'pending') return allTasks.filter(t => !t.done);
    if (currentFilter === 'done') return allTasks.filter(t => t.done);
    return allTasks;
}

async function uploadFile(file) {
    if (!file) return null;
    const formData = new FormData();
    formData.append('taskFile', file);

    const res = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include'
    });

    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'File upload failed');
    }

    const data = await res.json();
    return data.filePath;
}

function getCookie(name) {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop().split(';').shift();
}

function renderTasks() {
    const tasksList = document.querySelector('.tasks-list');
    const noTasks = document.querySelector('.no-tasks');

    const tasks = getFilteredTasks();
    tasksList.innerHTML = '';

    if (tasks.length === 0) {
        noTasks.style.display = 'block';
        return;
    }

    noTasks.style.display = 'none';

    tasks.forEach(task => {
        const wrapper = document.createElement('div');
        wrapper.classList.add('task-wrapper');

        wrapper.innerHTML = `
            <div class="task-card ${task.done ? 'done' : 'pending'}">
                <div>
                    <h3>${task.title}</h3>
                    <p>Due date: ${task.dueDate || '-'}</p>

                    ${task.file ? fileTemplate(task.file) : ''}
                </div>

                <div class="task-actions">
                    <button class="delete-btn" data-id="${task.id}">🗑️</button>
                    <button class="toggle-btn" data-id="${task.id}">${task.done ? '✔' : ''}</button>
                    <button class="edit-btn" data-id="${task.id}">Edit</button>
                </div>
            </div>

            <form class="edit-task-form" style="display: none;">
                <input type="text" name="title" value="${task.title}" required>
                <input type="date" name="dueDate" value="${task.dueDate || ''}">
                <label class="file-label">
                    📎 Choose file
                    <input type="file" name="taskFile" hidden>
                </label>
                <button type="submit">Save</button>
            </form>
        `;

        tasksList.appendChild(wrapper);
    });
    
    setupTaskEventListeners();
}

function setupTaskEventListeners() {
    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const wrapper = btn.closest('.task-wrapper');
            const form = wrapper.querySelector('.edit-task-form');
            form.style.display = form.style.display === 'none' ? 'block' : 'none';
            wrapper.querySelector('.task-card').classList.toggle('expanded');
        });
    });

    document.querySelectorAll('.toggle-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const taskId = btn.dataset.id;
            const task = allTasks.find(t => t.id == taskId);
            if (!task) return;
            try {
                const data = await graphqlFetch(`
                  mutation($id: ID!, $done: Boolean!) {
                    updateTaskStatus(id: $id, done: $done) {
                      id
                      done
                    }
                  }
                `, { id: taskId, done: !task.done });
        
                task.done = data.updateTaskStatus.done;
                renderTasks();
            } catch (err) {
                alert(err.message);
            }
        });
    });

    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const taskId = btn.dataset.id;
            if (!confirm('Are you sure you want to delete this task?')) return;
            try {
                await graphqlFetch(`
                  mutation($id: ID!) { deleteTask(id: $id) }
                `, { id: taskId });
        
                allTasks = allTasks.filter(t => t.id != taskId);
                renderTasks();
            } catch (err) {
                alert(err.message);
            }
        });
    });

    document.querySelectorAll('.edit-task-form').forEach(form => {
        form.addEventListener('submit', async e => {
            e.preventDefault();
            const wrapper = form.closest('.task-wrapper');
            const taskId = wrapper.querySelector('.edit-btn').dataset.id;
            const title = form.title.value.trim();
            const dueDate = form.dueDate.value;
            const fileInput = form.taskFile;
            let filePath = null;

            try {
                if (fileInput.files[0]) {
                    filePath = await uploadFile(fileInput.files[0]);
                }

                const data = await graphqlFetch(`
                  mutation($id: ID!, $title: String, $dueDate: String, $file: String) {
                    updateTask(id: $id, title: $title, dueDate: $dueDate, file: $file) {
                      id
                      title
                      dueDate
                      file
                    }
                  }
                `, { id: taskId, title, dueDate, file: filePath });
        
                const idx = allTasks.findIndex(t => t.id == taskId);
                allTasks[idx] = { ...allTasks[idx], ...data.updateTask };
                renderTasks();

                form.style.display = 'none';
                wrapper.querySelector('.task-card').classList.remove('expanded');
            } catch (err) {
                alert(err.message);
            }
        });
    });
}

function fileTemplate(filePath) {
    const filenameWithExt = filePath.split('/').pop();
    const dotIndex = filenameWithExt.lastIndexOf('.');
    const underscoreIndex = filenameWithExt.lastIndexOf('_');
    const originalName = filenameWithExt.substring(0, underscoreIndex) + filenameWithExt.substring(dotIndex);
    return `
        <p>📎 <a href="${filePath}" download="${originalName}">${originalName}</a></p>
    `;
}

const expandBtn = document.getElementById('expand-btn');
const addForm = document.getElementById('add-task-form');
const addCard = document.querySelector('.add-task-card');

if (expandBtn && addForm) {
    expandBtn.addEventListener('click', () => {
        addForm.style.display = addForm.style.display === 'none' ? 'block' : 'none';
        addCard.classList.toggle('expanded');
    });
}

if (addForm) {
    addForm.addEventListener('submit', async e => {
        e.preventDefault();
        const title = addForm.title.value.trim();
        const dueDate = addForm.dueDate.value;
        const fileInput = addForm.taskFile;
        let filePath = null;

        try {
            if (fileInput.files[0]) {
                filePath = await uploadFile(fileInput.files[0]);
            }

            const data = await graphqlFetch(`
              mutation($title: String!, $dueDate: String, $file: String) {
                addTask(title: $title, dueDate: $dueDate, file: $file) {
                  id
                  title
                  done
                  dueDate
                  file
                }
              }
            `, { title, dueDate, file: filePath });
      
            allTasks.push(data.addTask);
            renderTasks();
            addForm.reset();

            addForm.style.display = 'none';
            addCard.classList.remove('expanded');
        } catch (err) {
            alert(err.message);
        }
    });
}