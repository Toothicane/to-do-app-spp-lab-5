require('dotenv').config();

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { graphqlHTTP } = require('express-graphql');
const jwt = require('jsonwebtoken');
const { makeExecutableSchema } = require('@graphql-tools/schema');

const typeDefs = require('./graphql/schema');
const resolvers = require('./graphql/resolvers');

const fileRoutes = require('./routes/files');

const schema = makeExecutableSchema({ typeDefs, resolvers });

const app = express();

app.use(express.static('public'));
app.use(cors({
  origin: true,         
  credentials: true     
}));
app.use(express.json());
app.use(cookieParser()); 

app.use('/graphql', (req, res, next) => {
  try {
    let user = null;
    const token = req.cookies.token;
    if (token) {
      try {
        user = jwt.verify(token, process.env.JWT_SECRET);
      } catch {}
    }

    graphqlHTTP({
      schema,
      graphiql: true,
      context: { user, req, res }
    })(req, res, next);

  } catch (err) {
    console.error('GraphQL middleware error:', err);
    next(err);
  }
});

app.use('/api/files', fileRoutes);

const PORT = process.env.PORT;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

module.exports = app;