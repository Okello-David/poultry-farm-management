# User Guide

## Table of Contents

1. [Getting started](#getting-started)
2. [Flocks come first](#flocks-come-first)
3. [The flock selector](#the-flock-selector)
4. [Dashboard](#dashboard)
5. [Input Forms](#input-forms)
6. [Reports](#reports)
7. [Recommendations](#recommendations)
8. [Settings and thresholds](#settings-and-thresholds)
9. [Troubleshooting](#troubleshooting)

## Getting started

### Your account

There is no shared default login. The **first person to register becomes the owner** of the farm,
and their registration creates the farm itself. After that, registration closes — a second person
cannot sign themselves up.

To add a worker later, the farm owner reopens registration (`REGISTRATION_MODE=open` in `.env`,
then restart) or creates the account out of band. Ask whoever runs your server.

### Signing in

Open the app (http://localhost:3000 when running locally), enter your email and password. Sessions
last a week by default; after that you sign in again.

A wrong password and an unknown email give the same message on purpose — it stops anyone using the
login form to discover which email addresses have accounts.

### Getting around

The sidebar has four pages — **Dashboard**, **Input Forms**, **Reports**, **Recommendations** — and
the flock selector at the top. On a phone the sidebar is behind the **☰** button in the corner.

## Flocks come first

A **flock** (a batch of birds) is the unit everything hangs off. Egg collections, deaths, feed and
sales all belong to a flock, so **nothing can be recorded until one exists**.

On a brand-new farm the sidebar shows **"No flocks yet — Create your first flock"**. Tap it, and you
land on Input Forms with the **📦 Flocks** tab open.

### Creating a flock

| Field | Why it matters |
|---|---|
| **Flock name** | How you will refer to it, e.g. "Layers 2026". Must be unique |
| **Breed** | Optional but recommended: it unlocks comparison against what that breed *should* be doing at this age |
| **Start date** | When the birds arrived. Every age-based figure depends on it |
| **How many birds you started with** | The honest denominator for mortality. Get this right |
| **Age on arrival (days)** | Point-of-lay pullets are usually about 112 days. Leave 0 for day-olds |
| **What the birds cost** | Kept separate from running costs, so it does not distort monthly trends |

Save, and the flock is **selected automatically** — you can start recording straight away.

### Closing vs deleting

**Close** a flock when it is finished: it stays in your reports and history, marked "(closed)".
**Delete** only removes a flock that has no records at all. If you try to delete one with records,
the app tells you how many and asks you to close it instead — deleting would destroy the history
those numbers came from.

## The flock selector

At the top of the sidebar. It decides what you are looking at and what you are recording to:

- **A flock** — everything you view and enter applies to that flock.
- **All flocks** — a farm-wide view. Reports and the Dashboard work; the input forms still need a
  specific flock, and will say so.

Your choice is remembered between visits. If you only have one flock, it is picked for you.

## Dashboard

The farm at a glance for the selected flock (or all of them):

| Card | Meaning |
|---|---|
| **Birds** | How many are alive now, worked out from your starting count and every movement recorded since — not a number anyone types |
| **Losses / mortality** | Deaths, culls and losses as a share of the birds that ever entered the flock. Sales are not losses |
| **Eggs** | Collected, broken, and saleable, with trays computed from your eggs-per-tray setting |
| **Sick birds** | From your most recent health check |
| **Money** | Revenue, costs and profit for the period |

When the flock has a breed set, a **"Against the … standard"** panel compares its laying rate, feed
use and mortality with what that breed should be doing **at its current age**. This is the point of
recording breed and start date: 60% lay is excellent at week 20 and poor at week 30, and a single
flat target cannot tell you which you are looking at.

## Input Forms

Eight tabs. The banner at the top always shows which flock you are recording to, and how many birds
it currently has.

| Tab | Records |
|---|---|
| 🐔 **Birds** | Birds added, died, culled, and how many look sick, with cause and symptoms |
| 🌾 **Feed** | Feed bought: type, kilograms, cost, supplier |
| 💉 **Treatment** | Vaccinations, medication, deworming |
| 🌬️ **Husks** | Bedding |
| 📋 **Other Expense** | Labour, electricity, water, transport, equipment, repairs |
| 🥚 **Eggs** | Eggs collected and broken for a date |
| 💰 **Sales** | Bird sales — quantity, price, buyer, and how much was actually paid |
| 📦 **Flocks** | Create, close and delete flocks |

Things worth knowing:

- **You never type the flock size.** It is shown for you, derived from the starting count and
  everything recorded since. Typing it is what used to make every mortality figure wrong.
- **Supplier and buyer names become contacts automatically.** Type a name once; it is offered as a
  suggestion afterwards, and "what did I spend with this supplier" becomes answerable.
- **Eggs: record what you collected**, including broken ones. Trays are worked out from your
  eggs-per-tray setting — you never enter both.
- **One egg record per flock per day.** Re-saving the same date corrects that day rather than
  double-counting it.
- **Part payment is normal.** On a sale, untick "fully paid" and enter what was actually handed
  over; the balance shows as outstanding instead of being counted as cash you have.
- **Farm-level costs** (rent, a water pump) do not have to be forced onto a flock.

## Reports

Six tabs, all obeying the selected flock and the date range:

| Tab | Contents |
|---|---|
| **Overview** | Losses, laying rate, birds now, breakage, and the breed-standard comparison |
| **Financial** | Revenue, costs, and net position |
| **Costs** | Every cost record, filterable by Feed / Treatment / Bedding / Other |
| **Sales** | Every sale, with what has been paid |
| **Production** | Egg collections over time |
| **Bird Records** | The movement history — additions, deaths, culls |

Revenue is shown as both **invoiced** and **received**, so credit sales do not look like cash in
hand. Costs separate day-to-day spending from one-off purchases (a new feeder is not this month's
running cost).

## Recommendations

Reads your data and says what to look at, ranked by priority — high-priority items first. Each
suggestion says what it saw, why it matters, and what to do.

They are only as good as the records behind them: a flock with a breed, an accurate starting count
and regular egg and mortality entries gets advice grounded in what that breed should be doing at
that age. A flock with gaps gets vaguer advice.

Alerts (the banner at the top of the app) work the same way, but stay dismissed once acknowledged.

## Settings and thresholds

Farm settings decide when figures are flagged:

| Setting | Default | Effect |
|---|---|---|
| Eggs per tray | 30 | How every egg count is displayed |
| Mortality threshold | 5% | Above this, mortality is flagged |
| Sick bird threshold | 5% | Above this, sickness is flagged |
| Production drop threshold | 20% | A fall this size triggers an alert |

They apply farm-wide, so only a manager or owner can change them.

## Troubleshooting

**"No flocks yet"** — you have not created a flock. Tap "Create your first flock" in the sidebar, or
go to Input Forms → 📦 Flocks.

**"No flock selected"** — pick a flock in the sidebar selector. On a phone, open it with the ☰
button first.

**"Registration is closed"** — expected. Only the first account can self-register; ask the farm
owner to create yours.

**A form will not save** — read the message under the field. Dates cannot be in the future, counts
cannot be negative, and broken eggs cannot exceed eggs collected.

**"This flock has N records"** when deleting — deliberate. Close the flock instead; deleting would
take its history with it.

**Session expired** — sign in again. Sessions last a week.

**Everything shows zero** — check the flock selector and the date range. "All flocks" with no date
filter shows everything you have recorded.
