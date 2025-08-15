// src/api/syntheticDataClient.ts

export async function generateSyntheticData(prompt: string) {
  const res = await fetch('/api/jira/generate_synthetic_data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });
  if (!res.ok) throw new Error('Failed to generate synthetic data');
  return res.json();
}
