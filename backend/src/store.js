const config = require('./config');

const store = config.dataDriver === 'mysql'
  ? require('./stores/mysql-store')
  : require('./stores/memory-store');

module.exports = store;
