# Royal Sapphire · screen inventory

| Route | Page | Components | Reference |
|---|---|---|---|
| / | Home | AppHeader, ConnectButton, Link, SearchField, ListProblem, TokenCardSkeleton, TokenCard, EmptyState | 01 Sapphire · 12 DEX manta · 14 graduation |
| /explore | Explore | AppHeader, SearchField, ExploreStatus, ListProblem, TokenCardSkeleton, TokenCard, Sheet, Toggle | 04 Compass · 13 feed mixer |
| /token/:id | TokenDetail | AppHeader, TokenUnavailable, TokenStrip, Segmented, EmptyState, Checks, Passport, Link, FinishGraduation, SummaryRow | 02 Racer · 15 checks |
| /buy/:id | QuickTrade | AppHeader, TokenUnavailable, TokenStrip, Link, Segmented, Chips, SummaryRow, Stepper, Sheet | 10 Turbo · 25 review helmet |
| /sell/:id | QuickTrade | AppHeader, TokenUnavailable, TokenStrip, Link, Segmented, Chips, SummaryRow, Stepper, Sheet | 11 Motorcycle · 25 review · 27 hourglass |
| /launch | Create | AppHeader, Stepper, ArtPreview, EditRow, SummaryRow | 05 Rocket · 06 paint · 07 seal |
| /watchlist | Watchlist | AppHeader, EmptyState, Link, TokenCardSkeleton, TokenCard, WatchedWallets | 03 Panther · 16 falcon · 17 links |
| /portfolio | Portfolio | Link, TokenAvatar, AppHeader, ConnectButton, EmptyState, HoldingRow | 08 Vault · 24 activity · 22 earnings |
| /profile | Profile | AppHeader, ConnectButton, TokenAvatar, MenuEditButton, Toggle, MenuRow, Link | 09 Wolf · 21 headphones · 22 invite |
| /wallet | WalletHub | AppHeader, EmptyState, Link, TokenAvatar, MenuRow, WatchedWallets, Sheet | 18 Lock · 24 activity |
| /settings/trading | TradeSettings | AppHeader, Toggle | 19 Gearshift |
| /orders | Orders | Stepper, Link, AppHeader, EmptyState, PendingCard, MenuRow, Sheet | 20 Watch · 26 pen |

WatchedWallets is embedded in Watchlist and WalletHub. /create and /my-tokens redirect to Launch and Portfolio. Unknown paths redirect home. The gated DeployFactory operations page is excluded. Reference 23 (astronaut) is used for launched tokens within Portfolio.
