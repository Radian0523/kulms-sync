output "function_app_url" {
  description = "Azure Functions base URL"
  value       = "https://${azurerm_linux_function_app.main.default_hostname}/api"
}

output "cosmos_endpoint" {
  description = "Cosmos DB endpoint"
  value       = azurerm_cosmosdb_account.main.endpoint
}
