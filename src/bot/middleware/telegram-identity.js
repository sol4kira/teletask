export function userIdVerification(ctx, next) {
    if (!ctx.from?.id) {
        return ctx.reply(
            "Your Telegram identity could not be verified. Request declined."
        );
    }

    const userId = ctx.from.id.toString();

    ctx.state ??= {};
    ctx.state.ownerTelegramId = userId;

    return next();
}