// The main entrance and the ground in front of it.
import MainEntrance from './MainEntrance.jsx'
import FanZone from './FanZone.jsx'
import Screens from './Screens.jsx'
import Vehicles from './Vehicles.jsx'
import Visitors from './Visitors.jsx'

export default function Entrance({ match, compact, night, animate, people }) {
  return (
    <group name="entrance">
      <MainEntrance night={night} />
      <FanZone compact={compact} night={night} animate={animate} />
      <Screens match={match} animate={animate} />
      <Vehicles compact={compact} night={night} animate={animate} />
      {people && <Visitors compact={compact} night={night} animate={animate} />}
    </group>
  )
}
