# ContractorSupport.psm1 - Work Order Outreach & Fulfillment Dispatch

function New-WorkOrder {
    param(
        [Parameter(Mandatory)] [string],
        [Parameter(Mandatory)] [string],
        [Parameter(Mandatory)] [string],
        [string] = "Normal"
    )

    [PSCustomObject]@{
        WorkOrderId = 
        TradeOrScope = 
        Location = 
        Priority = 
        Status = "Unassigned"
        CreatedAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    }
}

function Invoke-ContractorOutreach {
    param(
        [Parameter(Mandatory)] [PSCustomObject],
        [Parameter(Mandatory)] [array]
    )

    # Prioritize current/active contractors first, then onboarded/new prospects
     =  |
        Where-Object { .Trade -eq .TradeOrScope -and .Available -eq True } |
        Sort-Object @{ Expression = { if (.Tier -eq "Current") { 0 } else { 1 } } }

    foreach ( in ) {
        Write-Output "Contacting  () via  for WO #..."
        # Replace with your SMS, email, portal webhook, or CRM logging call
    }
}

Export-ModuleMember -Function New-WorkOrder, Invoke-ContractorOutreach
