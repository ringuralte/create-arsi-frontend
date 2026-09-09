import { Link } from 'react-router'

export default function MaintenanceMode() {
  return (
    <main style={{ maxWidth: '40rem', margin: '4rem auto', padding: '2rem' }}>
      <h1>Under maintenance</h1>
      <p>Please check back in a few minutes.</p>
      <Link to="/">Back to home</Link>
    </main>
  )
}
