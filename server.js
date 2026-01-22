const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const db = require('./db');
const authRoutes = require('./src/routes/auth');
const notesRoutes = require('./src/routes/notes');
const projectsRoutes = require('./src/routes/projects');
const projectMembersRoutes = require('./src/routes/projectMembers');

app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
// Регистрируем маршруты участников ПЕРЕД маршрутами проектов, чтобы они обрабатывались первыми
app.use('/api/projects', projectMembersRoutes);
app.use('/api/projects', projectsRoutes);

const PORT = process.env.PORT || 5002;
app.listen(PORT, () => console.log(`Server on port ${PORT}`));
