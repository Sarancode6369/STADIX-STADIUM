// All clubs, fixtures and competitions are fictional.
export const MATCHES = [
  { id: 'falcons-comets', home: 'Northgate Falcons', away: 'Harbor Comets', homeCode: 'NGF', awayCode: 'HBC', kickoff: '2027-01-09T19:30:00', competition: 'Demo League · Round 14', tag: 'Headline fixture' },
  { id: 'titans-wolves', home: 'Ironvale Titans', away: 'Cedar Wolves', homeCode: 'IVT', awayCode: 'CDW', kickoff: '2027-01-16T17:00:00', competition: 'Demo League · Round 15', tag: 'Derby night' },
  { id: 'phoenix-rovers', home: 'Solstice Phoenix', away: 'Meridian Rovers', homeCode: 'SPX', awayCode: 'MRV', kickoff: '2027-01-23T20:00:00', competition: 'Demo Cup · Quarter-final', tag: 'Knockout' },
  { id: 'comets-titans', home: 'Harbor Comets', away: 'Ironvale Titans', homeCode: 'HBC', awayCode: 'IVT', kickoff: '2027-02-06T15:00:00', competition: 'Demo League · Round 16', tag: 'Matinee' },
  { id: 'wolves-phoenix', home: 'Cedar Wolves', away: 'Solstice Phoenix', homeCode: 'CDW', awayCode: 'SPX', kickoff: '2027-02-13T18:30:00', competition: 'Demo League · Round 17', tag: 'Under the lights' },
  { id: 'rovers-falcons', home: 'Meridian Rovers', away: 'Northgate Falcons', homeCode: 'MRV', awayCode: 'NGF', kickoff: '2027-02-20T19:00:00', competition: 'Demo League · Round 18', tag: 'Title race' },
]

export const getMatch = (id) => MATCHES.find((match) => match.id === id)
