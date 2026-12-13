import { cards } from "./build";
import type { HookCard } from "../types";

const BASE = ["#burnorwish", "#zerobytes", "#treeplanted", "#digitalritual"];
const EXTRA = ["#confession", "#wish", "#privacy", "#unsent", "#quietinternet", "#holdtorelease", "#noscroll", "#oneTree"];

export const BURNORWISH_EN: HookCard[] = cards("burnorwish.com", BASE, EXTRA, [
  ["confession", "The text you reread is the one to burn.", "Drafts are just memories with a send button.", "Hold. Release. Nothing stays on a server.", "I still reread the message I should have deleted.", "reread", "Would you burn the draft or send it?"],
  ["wish", "Make a wish the cloud cannot screenshot.", "Some wants shrink the second they are posted.", "This one leaves as light, not as a file.", "I want a quieter life than the one I perform.", "wish", "What would you wish if nobody could screenshot it?"],
  ["confession", "Say the apology you are not going to send.", "Unsent is still a kind of honesty.", "The ring fills. The bytes do not.", "I am sorry I left when you needed me loud.", "apology", "What apology is still sitting in your notes app?"],
  ["wish", "Plant a wish instead of a post.", "One tree. Zero archive.", "Gold instead of a feed.", "I wish the people I love felt chosen.", "wish", "Burn the thought, or plant it?"],
  ["confession", "Your camera roll is not a confessional.", "The photo you hide still has a location.", "Burn the sentence. Keep the lesson.", "I kept the photo that proves I was cruel.", "camera", "Which photo would you never post, but also never delete?"],
  ["confession", "The group chat does not need this sentence.", "You already typed it twice.", "Hold the mark. Let it go.", "I typed the cruel reply and deleted it twice.", "group", "Be honest: did you type it before you deleted it?"],
  ["wish", "Wish for the life that does not need an audience.", "Performance is a kind of storage.", "Release it without a backup.", "I wish I could want less and mean it.", "audience", "What do you want that you would never post?"],
  ["confession", "Name the habit you keep renaming.", "A new label is not a new life.", "Say it once. Save nothing.", "I call it a break. It is avoidance.", "habit", "What habit do you keep renaming?"],
  ["confession", "The almost-text is still a choice.", "Your thumb hovered. That counted.", "Burn the hover.", "I almost texted them at 1:13 a.m.", "almost-text", "What did you almost send last night?"],
  ["wish", "A birthday wish with no witnesses.", "Candles do not sync to the cloud.", "Hold until the ring closes.", "I wish this year I stop explaining myself.", "birthday", "Say the birthday wish, then let it burn."],
  ["confession", "Admit the comparison you made today.", "Their life is a crop. Yours is a rush.", "Burn the scoreboard.", "I compared my morning to a stranger highlight.", "comparison", "Who did you compare yourself to today?"],
  ["wish", "Wish in a room with no algorithm.", "The feed cannot rank a private want.", "One tree gets the credit. Not a like.", "I wish my work felt like mine again.", "algorithm", "What wish would you keep off every platform?"],
  ["confession", "Say the job you are afraid to leave.", "Loyalty can be a delay tactic.", "The truth can be short.", "I stay because leaving would disappoint them.", "job", "Are you staying out of love, or out of delay?"],
  ["confession", "Confess the promise you broke quietly.", "Nobody screenshotted it. You still know.", "Release it without a thread.", "I promised I would call and I did not.", "promise", "Which quiet promise is still open?"],
  ["wish", "Wish for sleep that is not a performance.", "Rest does not need a story.", "Plant that. Walk away.", "I wish I could rest without earning it.", "sleep", "What would rest look like if you did not post it?"],
  ["confession", "The voice note you replay is a confession.", "You already know the line that stings.", "Burn the loop.", "I replay their voice note to feel chosen.", "voice", "Which voice note should you stop replaying?"],
  ["confession", "Admit you wanted them to notice.", "The post was a flare, not a feeling.", "Hold the mark until the flare dies.", "I posted so they would see I was fine.", "notice", "Was the last post a feeling, or a flare?"],
  ["wish", "A wish with a thumbprint, not a login.", "No account. No archive. No ad.", "The ring is the only signature.", "I wish I could vanish a month and be loved anyway.", "thumbprint", "Would you sign a wish with a thumb, not a login?"],
  ["confession", "Say the envy without dressing it up.", "Inspiration is sometimes just hunger.", "Burn the costume.", "I am not inspired. I am envious.", "envy", "Inspiration or envy — which one was it today?"],
  ["wish", "Wish the friendship back without a paragraph.", "Long texts are often fear.", "One sentence. Then fire.", "I wish we were easy again.", "friendship", "Who do you miss without knowing how to say it?"],
  ["confession", "The search history is a diary you deny.", "You can clear it. You still typed it.", "Burn the question. Keep the courage.", "I searched how to leave without a scene.", "search", "What did you search that you would never say out loud?"],
  ["wish", "Make a wish that does not improve your brand.", "Some wants are off-strategy. Good.", "Zero bytes. One tree.", "I wish I cared less about looking consistent.", "brand", "What do you want that is off-brand on purpose?"],
  ["confession", "Tell the truth about why you are still awake.", "Midnight is when the draft gets honest.", "Let the screen go dark for real.", "I am awake because I do not want tomorrow.", "awake", "Why are you actually still awake?"],
  ["wish", "Wish for a Sunday with no proof.", "If it is not posted, it still happened.", "Plant it in the quiet.", "I wish for one day nobody can rate.", "Sunday", "What would you do on a day with no proof?"],
  ["confession", "Admit the apology you want but will not request.", "Waiting is also a sentence.", "You can burn the waiting.", "I want them to apologize first. They will not.", "apology", "Are you waiting for an apology you will never request?"],
  ["wish", "A small wish is still a ritual.", "Not every release has to be cinematic.", "Hold. Plant. Leave.", "I wish the kitchen felt like home again.", "small", "What small wish have you been too proud to say?"],
  ["confession", "Say the boundary you keep negotiating away.", "A soft no still stores the resentment.", "Do not save the resentment.", "I said yes and meant please stop.", "boundary", "Where did you say yes and mean stop?"],
  ["wish", "Wish them well without a reply.", "Goodwill does not need a thread.", "Gold sprout. No notification.", "I wish you well and I will not text it.", "well", "Who would you bless without hitting send?"],
  ["confession", "The note titled later is a confession.", "Later is where the truth waits.", "Open it. Burn it. Plant the tree.", "I wrote it in a note titled later.", "later", "What is sitting in a note titled later?"],
  ["wish", "Ask for a life that fits in your actual hands.", "The fantasy is heavier than the day.", "Release the extra.", "I wish my days were smaller and kinder.", "hands", "What would a smaller, kinder day include?"],
  ["confession", "Admit you performed being healed.", "A caption is a poor cast.", "Burn the performance.", "I am not over it. I am just quiet online.", "healed", "Are you healed, or just quiet online?"],
  ["wish", "Last wish: be unsearchable tonight.", "Privacy can be a kindness to yourself.", "0 bytes saved. 1 tree planted.", "I wish none of this had to be stored.", "unsearchable", "If it is not stored, did you still mean it?"],
]);
