resource "azurerm_resource_group" "main" {
  name     = "rg-kulms-sync"
  location = var.location
}

# --- Cosmos DB ---

resource "azurerm_cosmosdb_account" "main" {
  name                = "cosmos-kulms-sync"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  offer_type          = "Standard"
  kind                = "GlobalDocumentDB"

  capabilities {
    name = "EnableServerless"
  }

  consistency_policy {
    consistency_level = "Session"
  }

  geo_location {
    location          = azurerm_resource_group.main.location
    failover_priority = 0
  }
}

resource "azurerm_cosmosdb_sql_database" "main" {
  name                = "kulms-sync"
  resource_group_name = azurerm_resource_group.main.name
  account_name        = azurerm_cosmosdb_account.main.name
}

resource "azurerm_cosmosdb_sql_container" "sync_data" {
  name                = "sync-data"
  resource_group_name = azurerm_resource_group.main.name
  account_name        = azurerm_cosmosdb_account.main.name
  database_name       = azurerm_cosmosdb_sql_database.main.name
  partition_key_paths = ["/userId"]
}

# --- Storage Account (for Functions) ---

resource "azurerm_storage_account" "main" {
  name                     = "stkulmsync"
  resource_group_name      = azurerm_resource_group.main.name
  location                 = azurerm_resource_group.main.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
}

# --- Application Insights ---

resource "azurerm_application_insights" "main" {
  name                = "ai-kulms-sync"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  application_type    = "Node.JS"
}

# --- Function App ---

resource "azurerm_service_plan" "main" {
  name                = "plan-kulms-sync"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  os_type             = "Linux"
  sku_name            = "Y1"
}

resource "azurerm_linux_function_app" "main" {
  name                       = "func-kulms-sync"
  location                   = azurerm_resource_group.main.location
  resource_group_name        = azurerm_resource_group.main.name
  service_plan_id            = azurerm_service_plan.main.id
  storage_account_name       = azurerm_storage_account.main.name
  storage_account_access_key = azurerm_storage_account.main.primary_access_key

  site_config {
    application_stack {
      node_version = "20"
    }
    cors {
      allowed_origins = ["https://lms.gakusei.kyoto-u.ac.jp"]
    }
  }

  app_settings = {
    "APPINSIGHTS_INSTRUMENTATIONKEY"        = azurerm_application_insights.main.instrumentation_key
    "APPLICATIONINSIGHTS_CONNECTION_STRING"  = azurerm_application_insights.main.connection_string
    "COSMOS_CONNECTION_STRING"               = azurerm_cosmosdb_account.main.primary_sql_connection_string
    "COSMOS_DATABASE_ID"                     = azurerm_cosmosdb_sql_database.main.name
    "COSMOS_CONTAINER_ID"                    = azurerm_cosmosdb_sql_container.sync_data.name
    "JWT_SECRET"                             = var.jwt_secret
  }
}
