// Fictional stands. `price` is the lower-tier demo price; other tiers scale from it.
export const STANDS = [
  { id: 'north', name: 'North Stand', view: 'Behind the goal, loud and close', price: 30 },
  { id: 'south', name: 'South Stand', view: 'Behind the goal, by the main gate', price: 35 },
  { id: 'east', name: 'East Stand', view: 'Side-on view along the touchline', price: 50 },
  { id: 'west', name: 'West Stand', view: 'Halfway-line view above the tunnel', price: 80 },
]

export const getStand = (id) => STANDS.find((stand) => stand.id === id)
export const MAX_SEATS = 6
