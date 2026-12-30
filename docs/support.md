# Jellycut support

## Website inbox

Use **Support** in Studio or the editor to start a ticket, choose a topic and send a text message. Customers see their own conversations and unread badge. The conversation menu opens history and closes a ticket. Each customer can have one open ticket and start up to five per day.

Open [Admin support](http://localhost:4310/admin/support) to search tickets by name, email, ticket number or message, mark priority, assign a ticket to yourself, use a quick reply, or resolve and reopen a conversation. Notes are internal. Select the customer email to check their account. A user must be signed in to send or receive messages. The website checks for replies every few seconds while the conversation is visible.

## Optional Discord bot

Leave all four variables empty for the web inbox alone. To add Discord, create a bot in the [Discord Developer Portal](https://discord.com/developers/applications). Enable **Message Content Intent** in the bot settings. Install it on a server you control with Manage Channels, View Channels, Send Messages and Read Message History permissions. Use a dedicated category and a support role reserved for trusted staff. Give the bot access to that category. The role ID must differ from the server ID. Discord server administrators can still view private channels.

In Discord enable Developer Mode and copy the server, category and role IDs. Put these values in the server's ignored `.env.local` file. Keep the token out of the browser, chat, screenshots and source control.

```dotenv
DISCORD_BOT_TOKEN=
DISCORD_GUILD_ID=
DISCORD_SUPPORT_CATEGORY_ID=
DISCORD_SUPPORT_ROLE_ID=
```

Restart the long-running Next server. It polls Discord over outbound HTTPS. No public webhook or extra process is required. A server that suspends between requests cannot keep polling. Tickets opened with this setup get a private text channel. Older web-only tickets stay on the website. Check the staff inbox for delivery errors. Keep the channel topic, category and access overrides intact. Closing a ticket keeps the channel so an admin can reopen it. Archive old rooms in Discord according to your retention policy and available category capacity.

1. Open a test ticket as a customer. Confirm that an ordinary Discord member cannot view its channel.
2. Every normal text message from a member of the support role goes to the customer. Begin an internal Discord comment with `//` to skip delivery. Private notes in the web inbox only appear there. Bot messages and webhooks are ignored.
3. Reply from the web inbox and verify the text appears in Discord. The bot suppresses notifications from mentions. Edits, deletes and file attachments are not synchronized.
4. Type `!close` as staff to resolve the ticket. If Discord is unavailable, continue from the web inbox. Unsent messages retry while the ticket is active.

The integration uses [Discord channel creation](https://docs.discord.com/developers/resources/guild#create-guild-channel), [message history and delivery](https://docs.discord.com/developers/resources/message) and [message content access](https://docs.discord.com/developers/events/gateway#message-content-intent).
