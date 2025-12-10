const { gql } = require('graphql-tag');

const typeDefs = `

  type User {
    id: ID!
    login: String!
  }

  type Task {
    id: ID!
    title: String!
    done: Boolean!
    dueDate: String
    file: String
  }

  type Query {
    # Получить все задачи
    tasks: [Task!]!
  }

  type Mutation {

    register(login: String!, password: String!): String!

    login(login: String!, password: String!): String!

    addTask(title: String!, dueDate: String, file: String): Task!

    updateTask(
      id: ID!
      title: String
      dueDate: String
      done: Boolean
      file: String
    ): Task!

    updateTaskStatus(
        id: ID!, 
        done: Boolean!
    ): Task!

    deleteTask(
        id: ID!
    ): Boolean!

    logout: Boolean!
  }
`;

module.exports = typeDefs;