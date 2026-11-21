const express = require('express');
const cors = require('cors');
require('dotenv').config();

const classesRoutes = require('./routes/classesRoutes');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api', classesRoutes);

const port = Number(process.env.PORT) || 5000;

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}

module.exports = app;