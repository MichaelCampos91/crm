import { testConnection } from './init.js'

console.log('🔄 Testando conexão com PostgreSQL...')
testConnection()
  .then(success => {
    if (success) {
      console.log('✅ Migração concluída! Banco de dados conectado com sucesso.')
      console.log('ℹ️  As tabelas devem ser criadas manualmente via schema.sql no pgAdmin')
    } else {
      console.error('❌ Falha na conexão com o banco de dados')
      process.exit(1)
    }
  })
  .catch(error => {
    console.error('❌ Erro:', error.message)
    process.exit(1)
  })
