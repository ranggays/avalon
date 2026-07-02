use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

declare_id!("EUNbgkQb9Vq39qfKv5hLqFWD3kCXHQ2HM2p6wVsudi6n");

const BPS_DENOMINATOR: u128 = 10_000;
const MAX_ASSETS: usize = 8;

#[program]
pub mod backend {
    use super::*;

    pub fn initialize_protocol(ctx: Context<InitializeProtocol>) -> Result<()> {
        let protocol = &mut ctx.accounts.protocol;
        protocol.admin = ctx.accounts.admin.key();
        protocol.bump = ctx.bumps.protocol;
        Ok(())
    }

    pub fn initialize_reserve(
        ctx: Context<InitializeReserve>,
        asset_id: u8,
        decimals: u8,
        ltv_bps: u16,
        liquidation_threshold_bps: u16,
        deposit_cap: u64,
        borrow_cap: u64,
        price_usd: u64,
    ) -> Result<()> {
        require!(ltv_bps <= liquidation_threshold_bps, AvalonError::InvalidRiskConfig);
        require!(
            u128::from(liquidation_threshold_bps) <= BPS_DENOMINATOR,
            AvalonError::InvalidRiskConfig
        );
        require!(price_usd > 0, AvalonError::InvalidPrice);
        require!(decimals == ctx.accounts.mint.decimals, AvalonError::InvalidDecimals);

        let reserve = &mut ctx.accounts.reserve;
        reserve.protocol = ctx.accounts.protocol.key();
        reserve.mint = ctx.accounts.mint.key();
        reserve.vault = ctx.accounts.vault.key();
        reserve.asset_id = asset_id;
        reserve.decimals = decimals;
        reserve.ltv_bps = ltv_bps;
        reserve.liquidation_threshold_bps = liquidation_threshold_bps;
        reserve.deposit_cap = deposit_cap;
        reserve.borrow_cap = borrow_cap;
        reserve.price_usd = price_usd;
        reserve.supplied_amount = 0;
        reserve.borrowed_amount = 0;
        reserve.reserve_bump = ctx.bumps.reserve;
        reserve.vault_authority_bump = ctx.bumps.vault_authority;
        Ok(())
    }

    pub fn set_reserve_price(ctx: Context<SetReservePrice>, price_usd: u64) -> Result<()> {
        require!(price_usd > 0, AvalonError::InvalidPrice);
        ctx.accounts.reserve.price_usd = price_usd;
        Ok(())
    }

    pub fn supply(ctx: Context<Supply>, amount: u64) -> Result<()> {
        require!(amount > 0, AvalonError::InvalidAmount);
        let reserve = &ctx.accounts.reserve;
        let next_supplied = reserve
            .supplied_amount
            .checked_add(amount)
            .filter(|next| *next <= reserve.deposit_cap)
            .ok_or(AvalonError::DepositCapExceeded)?;
        let asset_id = reserve.asset_id;
        let collateral_delta = reserve.risk_adjusted_value(amount)?;

        token::transfer(ctx.accounts.transfer_to_vault_context(), amount)?;

        let reserve = &mut ctx.accounts.reserve;
        reserve.supplied_amount = next_supplied;
        let obligation = &mut ctx.accounts.obligation;
        obligation.init_if_needed(ctx.accounts.owner.key(), ctx.bumps.obligation);
        obligation.add_deposit(asset_id, amount)?;
        obligation.collateral_value_usd = obligation
            .collateral_value_usd
            .checked_add(collateral_delta)
            .ok_or(AvalonError::MathOverflow)?;
        Ok(())
    }

    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        require!(amount > 0, AvalonError::InvalidAmount);
        let reserve = &mut ctx.accounts.reserve;
        let obligation = &mut ctx.accounts.obligation;
        let collateral_delta = reserve.risk_adjusted_value(amount)?;

        obligation.sub_deposit(reserve.asset_id, amount)?;
        let next_collateral = obligation
            .collateral_value_usd
            .checked_sub(collateral_delta)
            .ok_or(AvalonError::MathOverflow)?;
        require!(next_collateral >= obligation.debt_value_usd, AvalonError::UnhealthyPosition);

        reserve.supplied_amount = reserve
            .supplied_amount
            .checked_sub(amount)
            .ok_or(AvalonError::MathOverflow)?;
        obligation.collateral_value_usd = next_collateral;
        let mint = reserve.mint;
        let bump = [reserve.vault_authority_bump];
        let signer_seeds: &[&[&[u8]]] = &[&[b"vault_authority", mint.as_ref(), &bump]];
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.user_token.to_account_info(),
                    authority: ctx.accounts.vault_authority.to_account_info(),
                },
                signer_seeds,
            ),
            amount,
        )?;
        Ok(())
    }

    pub fn borrow(ctx: Context<Borrow>, amount: u64) -> Result<()> {
        require!(amount > 0, AvalonError::InvalidAmount);
        let reserve = &mut ctx.accounts.reserve;
        let obligation = &mut ctx.accounts.obligation;
        let debt_delta = reserve.usd_value(amount)?;
        let next_debt = obligation
            .debt_value_usd
            .checked_add(debt_delta)
            .ok_or(AvalonError::MathOverflow)?;

        require!(obligation.collateral_value_usd >= next_debt, AvalonError::BorrowLimitExceeded);
        require!(ctx.accounts.vault.amount >= amount, AvalonError::InsufficientLiquidity);
        let next_borrowed = reserve
            .borrowed_amount
            .checked_add(amount)
            .filter(|next| *next <= reserve.borrow_cap)
            .ok_or(AvalonError::BorrowCapExceeded)?;

        obligation.add_borrow(reserve.asset_id, amount)?;
        obligation.debt_value_usd = next_debt;
        reserve.borrowed_amount = next_borrowed;
        let mint = reserve.mint;
        let bump = [reserve.vault_authority_bump];
        let signer_seeds: &[&[&[u8]]] = &[&[b"vault_authority", mint.as_ref(), &bump]];
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.user_token.to_account_info(),
                    authority: ctx.accounts.vault_authority.to_account_info(),
                },
                signer_seeds,
            ),
            amount,
        )?;
        Ok(())
    }

    pub fn repay(ctx: Context<Repay>, amount: u64) -> Result<()> {
        require!(amount > 0, AvalonError::InvalidAmount);
        let reserve = &mut ctx.accounts.reserve;
        let obligation = &mut ctx.accounts.obligation;
        obligation.sub_borrow(reserve.asset_id, amount)?;
        let debt_delta = reserve.usd_value(amount)?;

        reserve.borrowed_amount = reserve
            .borrowed_amount
            .checked_sub(amount)
            .ok_or(AvalonError::MathOverflow)?;
        obligation.debt_value_usd = obligation
            .debt_value_usd
            .checked_sub(debt_delta.min(obligation.debt_value_usd))
            .ok_or(AvalonError::MathOverflow)?;

        token::transfer(ctx.accounts.transfer_to_vault_context(), amount)?;
        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeProtocol<'info> {
    #[account(
        init,
        payer = admin,
        space = Protocol::SPACE,
        seeds = [b"protocol"],
        bump
    )]
    pub protocol: Account<'info, Protocol>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct InitializeReserve<'info> {
    #[account(mut, has_one = admin)]
    pub protocol: Account<'info, Protocol>,
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(
        init,
        payer = admin,
        space = Reserve::SPACE,
        seeds = [b"reserve", mint.key().as_ref()],
        bump
    )]
    pub reserve: Account<'info, Reserve>,
    #[account(
        init,
        payer = admin,
        token::mint = mint,
        token::authority = vault_authority
    )]
    pub vault: Account<'info, TokenAccount>,
    /// CHECK: PDA authority used only as a token account owner.
    #[account(
        seeds = [b"vault_authority", mint.key().as_ref()],
        bump
    )]
    pub vault_authority: UncheckedAccount<'info>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct SetReservePrice<'info> {
    #[account(has_one = admin)]
    pub protocol: Account<'info, Protocol>,
    pub admin: Signer<'info>,
    #[account(mut, has_one = protocol)]
    pub reserve: Account<'info, Reserve>,
}

#[derive(Accounts)]
pub struct Supply<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(
        init_if_needed,
        payer = owner,
        space = Obligation::SPACE,
        seeds = [b"obligation", owner.key().as_ref()],
        bump
    )]
    pub obligation: Account<'info, Obligation>,
    #[account(mut)]
    pub reserve: Account<'info, Reserve>,
    #[account(mut, address = reserve.vault)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, constraint = user_token.mint == reserve.mint)]
    pub user_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

impl<'info> Supply<'info> {
    fn transfer_to_vault_context(&self) -> CpiContext<'_, '_, '_, 'info, Transfer<'info>> {
        CpiContext::new(
            self.token_program.to_account_info(),
            Transfer {
                from: self.user_token.to_account_info(),
                to: self.vault.to_account_info(),
                authority: self.owner.to_account_info(),
            },
        )
    }
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [b"obligation", owner.key().as_ref()], bump = obligation.bump, has_one = owner)]
    pub obligation: Account<'info, Obligation>,
    #[account(mut)]
    pub reserve: Account<'info, Reserve>,
    #[account(mut, address = reserve.vault)]
    pub vault: Account<'info, TokenAccount>,
    /// CHECK: PDA authority used only to sign vault token transfers.
    #[account(
        seeds = [b"vault_authority", reserve.mint.as_ref()],
        bump = reserve.vault_authority_bump
    )]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(mut, constraint = user_token.mint == reserve.mint)]
    pub user_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Borrow<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [b"obligation", owner.key().as_ref()], bump = obligation.bump, has_one = owner)]
    pub obligation: Account<'info, Obligation>,
    #[account(mut)]
    pub reserve: Account<'info, Reserve>,
    #[account(mut, address = reserve.vault)]
    pub vault: Account<'info, TokenAccount>,
    /// CHECK: PDA authority used only to sign vault token transfers.
    #[account(
        seeds = [b"vault_authority", reserve.mint.as_ref()],
        bump = reserve.vault_authority_bump
    )]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(mut, constraint = user_token.mint == reserve.mint)]
    pub user_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Repay<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [b"obligation", owner.key().as_ref()], bump = obligation.bump, has_one = owner)]
    pub obligation: Account<'info, Obligation>,
    #[account(mut)]
    pub reserve: Account<'info, Reserve>,
    #[account(mut, address = reserve.vault)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, constraint = user_token.mint == reserve.mint)]
    pub user_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

impl<'info> Repay<'info> {
    fn transfer_to_vault_context(&self) -> CpiContext<'_, '_, '_, 'info, Transfer<'info>> {
        CpiContext::new(
            self.token_program.to_account_info(),
            Transfer {
                from: self.user_token.to_account_info(),
                to: self.vault.to_account_info(),
                authority: self.owner.to_account_info(),
            },
        )
    }
}

#[account]
pub struct Protocol {
    pub admin: Pubkey,
    pub bump: u8,
}

impl Protocol {
    pub const SPACE: usize = 8 + 32 + 1;
}

#[account]
pub struct Reserve {
    pub protocol: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,
    pub asset_id: u8,
    pub decimals: u8,
    pub ltv_bps: u16,
    pub liquidation_threshold_bps: u16,
    pub deposit_cap: u64,
    pub borrow_cap: u64,
    pub supplied_amount: u64,
    pub borrowed_amount: u64,
    pub price_usd: u64,
    pub reserve_bump: u8,
    pub vault_authority_bump: u8,
}

impl Reserve {
    pub const SPACE: usize = 8 + 32 + 32 + 32 + 1 + 1 + 2 + 2 + 8 + 8 + 8 + 8 + 8 + 1 + 1;

    fn usd_value(&self, amount: u64) -> Result<u128> {
        let scale = 10_u128
            .checked_pow(u32::from(self.decimals))
            .ok_or(AvalonError::MathOverflow)?;
        u128::from(amount)
            .checked_mul(u128::from(self.price_usd))
            .ok_or(AvalonError::MathOverflow)?
            .checked_div(scale)
            .ok_or(AvalonError::MathOverflow.into())
    }

    fn risk_adjusted_value(&self, amount: u64) -> Result<u128> {
        self.usd_value(amount)?
            .checked_mul(u128::from(self.ltv_bps))
            .ok_or(AvalonError::MathOverflow)?
            .checked_div(BPS_DENOMINATOR)
            .ok_or(AvalonError::MathOverflow.into())
    }
}

#[account]
pub struct Obligation {
    pub owner: Pubkey,
    pub bump: u8,
    pub collateral_value_usd: u128,
    pub debt_value_usd: u128,
    pub deposits: [AssetBalance; MAX_ASSETS],
    pub borrows: [AssetBalance; MAX_ASSETS],
}

impl Obligation {
    pub const SPACE: usize = 8 + 32 + 1 + 16 + 16 + (AssetBalance::SPACE * MAX_ASSETS * 2);

    fn init_if_needed(&mut self, owner: Pubkey, bump: u8) {
        if self.owner == Pubkey::default() {
            self.owner = owner;
            self.bump = bump;
        }
    }

    fn add_deposit(&mut self, asset_id: u8, amount: u64) -> Result<()> {
        add_balance(&mut self.deposits, asset_id, amount)
    }

    fn sub_deposit(&mut self, asset_id: u8, amount: u64) -> Result<()> {
        sub_balance(&mut self.deposits, asset_id, amount)
    }

    fn add_borrow(&mut self, asset_id: u8, amount: u64) -> Result<()> {
        add_balance(&mut self.borrows, asset_id, amount)
    }

    fn sub_borrow(&mut self, asset_id: u8, amount: u64) -> Result<()> {
        let balance = find_balance_mut(&mut self.borrows, asset_id).ok_or(AvalonError::NothingToRepay)?;
        require!(balance.amount >= amount, AvalonError::RepayAmountTooHigh);
        balance.amount = balance
            .amount
            .checked_sub(amount)
            .ok_or(AvalonError::MathOverflow)?;
        Ok(())
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default)]
pub struct AssetBalance {
    pub asset_id: u8,
    pub initialized: bool,
    pub amount: u64,
}

impl AssetBalance {
    pub const SPACE: usize = 1 + 1 + 8;
}

fn add_balance(balances: &mut [AssetBalance; MAX_ASSETS], asset_id: u8, amount: u64) -> Result<()> {
    if let Some(balance) = find_balance_mut(balances, asset_id) {
        balance.amount = balance
            .amount
            .checked_add(amount)
            .ok_or(AvalonError::MathOverflow)?;
        return Ok(());
    }

    let balance = balances
        .iter_mut()
        .find(|balance| !balance.initialized)
        .ok_or(AvalonError::TooManyAssets)?;
    balance.asset_id = asset_id;
    balance.initialized = true;
    balance.amount = amount;
    Ok(())
}

fn sub_balance(balances: &mut [AssetBalance; MAX_ASSETS], asset_id: u8, amount: u64) -> Result<()> {
    let balance = find_balance_mut(balances, asset_id).ok_or(AvalonError::InsufficientPosition)?;
    require!(balance.amount >= amount, AvalonError::InsufficientPosition);
    balance.amount = balance
        .amount
        .checked_sub(amount)
        .ok_or(AvalonError::MathOverflow)?;
    Ok(())
}

fn find_balance_mut(
    balances: &mut [AssetBalance; MAX_ASSETS],
    asset_id: u8,
) -> Option<&mut AssetBalance> {
    balances
        .iter_mut()
        .find(|balance| balance.initialized && balance.asset_id == asset_id)
}

#[error_code]
pub enum AvalonError {
    #[msg("Amount must be greater than zero.")]
    InvalidAmount,
    #[msg("Risk configuration is invalid.")]
    InvalidRiskConfig,
    #[msg("Price must be greater than zero.")]
    InvalidPrice,
    #[msg("Reserve decimals must match the mint decimals.")]
    InvalidDecimals,
    #[msg("The deposit cap would be exceeded.")]
    DepositCapExceeded,
    #[msg("The borrow cap would be exceeded.")]
    BorrowCapExceeded,
    #[msg("The reserve does not have enough liquidity.")]
    InsufficientLiquidity,
    #[msg("The requested action would make the position unhealthy.")]
    UnhealthyPosition,
    #[msg("The requested borrow exceeds collateral limits.")]
    BorrowLimitExceeded,
    #[msg("The obligation has no matching position or not enough balance.")]
    InsufficientPosition,
    #[msg("The obligation has no debt to repay for this asset.")]
    NothingToRepay,
    #[msg("Repay amount exceeds outstanding debt.")]
    RepayAmountTooHigh,
    #[msg("The obligation already tracks the maximum number of assets.")]
    TooManyAssets,
    #[msg("Math overflow.")]
    MathOverflow,
}
