const fs = require('fs').promises;
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const usersPath = path.join(__dirname, '..', 'data', 'users.json');
const tasksPath = path.join(__dirname, '..', 'data', 'tasks.json');
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('JWT_SECRET is not defined in environment variables');

async function loadUsers() {
  const data = await fs.readFile(usersPath, 'utf-8');
  return JSON.parse(data);
}

async function saveUsers(users) {
  await fs.writeFile(usersPath, JSON.stringify(users, null, 2), 'utf-8');
}

async function loadTasks() {
  try {
    const data = await fs.readFile(tasksPath, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function saveTasks(tasks) {
  await fs.writeFile(tasksPath, JSON.stringify(tasks, null, 2), 'utf-8');
}

const resolvers = {
  Query: {
    tasks: async (_, __, context) => {
      if (!context.user) throw new Error('Unauthorized');
      console.log('User in context:', context.user);
      return await loadTasks();
    }
  },

  Mutation: {
    register: async (_, { login, password }) => {
        try {
          if (!login || !password) throw new Error("Login and password are required.");
      
          const users = await loadUsers();
          const existing = users.find(u => u.login === login);
          if (existing) throw new Error("User already exists.");
      
          const hashed = await bcrypt.hash(password, 10);
          const newUser = {
            id: users.length ? Math.max(...users.map(u => u.id)) + 1 : 1,
            login,
            password: hashed
          };
          users.push(newUser);
          await saveUsers(users);
      
          return "User registered successfully";
          
        } catch (err) {
          throw new Error(err.message);
        }
    },      

    login: async (_, { login, password }, context) => {
      const { res } = context;
      if (!res) throw new Error('Response object missing');
      
      const users = await loadUsers();  
      const user = users.find(u => u.login === login);
      if (!user) throw new Error('Invalid login or password');

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) throw new Error('Invalid login or password');

      const token = jwt.sign({ id: user.id, login: user.login }, JWT_SECRET, { expiresIn: '1h' });

      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 60 * 60 * 1000,
        sameSite: 'lax'
      });

      return "Login successful";
    },

    addTask: async (_, { title, dueDate, file }, context) => {
      const { user } = context;
      if (!user) throw new Error('Unauthorized');
      if (!title || title.trim() === '') throw new Error('Task title is required');

      const tasks = await loadTasks();
      const newId = tasks.length ? Math.max(...tasks.map(t => t.id)) + 1 : 1;

      const newTask = {
        id: newId,
        title: title.trim(),
        done: false,
        dueDate: dueDate || null,
        file: file || null
      };

      tasks.push(newTask);
      await saveTasks(tasks);

      return newTask;
    },

    updateTask: async (_, { id, title, dueDate, done, file }, context) => {
      const { user } = context;
      if (!user) throw new Error('Unauthorized');

      const tasks = await loadTasks();
      const taskIndex = tasks.findIndex(t => t.id == id);
      if (taskIndex === -1) throw new Error('Task not found');

      const task = tasks[taskIndex];

      if (title !== undefined) task.title = title;
      if (dueDate !== undefined) task.dueDate = dueDate;
      if (done !== undefined) task.done = done;
      if (file !== undefined) task.file = file;

      tasks[taskIndex] = task;
      await saveTasks(tasks);

      return task;
    },

    updateTaskStatus: async (_, { id, done }, context) => {
      const { user } = context;
      if (!user) throw new Error('Unauthorized');

      const tasks = await loadTasks();
      const taskIndex = tasks.findIndex(t => t.id == id);
      if (taskIndex === -1) throw new Error('Task not found');

      tasks[taskIndex].done = done;
      await saveTasks(tasks);

      return tasks[taskIndex];
    },

    deleteTask: async (_, { id }, context) => {
      const { user } = context;
      if (!user) throw new Error('Unauthorized');

      const tasks = await loadTasks();
      const taskIndex = tasks.findIndex(t => t.id == id);
      if (taskIndex === -1) throw new Error('Task not found');

      const task = tasks[taskIndex];

      if (task.file) {
        const filePath = path.join(__dirname, '..', 'public', task.file); // путь к файлу
        try {
          await fs.access(filePath);
          await fs.unlink(filePath);
          console.log(`File deleted: ${filePath}`);
        } catch (err) {
          console.warn(`File not found or cannot delete: ${filePath}`);
        }
      }

      tasks.splice(taskIndex, 1);
      await saveTasks(tasks);

      return true;
    },

    logout: async (_, __, context) => {
      const { res } = context;
      if (!res) throw new Error('Server context not found');
    
        res.clearCookie('token', {
          httpOnly: true,
          secure: false,
          sameSite: 'lax'
        });
    
        return true;
    }

  }
};

module.exports = resolvers;