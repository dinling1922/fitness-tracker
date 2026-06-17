export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { token, databaseId, session, machines } = req.body

  if (!token || !databaseId) {
    return res.status(400).json({ error: 'Missing Notion credentials' })
  }

  const byMachine = {}
  session.sets.forEach(set => {
    if (!byMachine[set.machineName]) byMachine[set.machineName] = []
    byMachine[set.machineName].push(set)
  })

  const results = []
  for (const [machineName, sets] of Object.entries(byMachine)) {
    const machine = machines.find(m => m.id === sets[0].machineId)
    const setsText = sets.map(s => `第${s.setNumber}組 ${s.weight !== null ? s.weight + 'kg' : '空車'}×${s.reps}${s.feedback ? ' [' + s.feedback + ']' : ''}`).join('\n')
    const aiText = sets.filter(s => s.aiAnalysis).map(s => s.aiAnalysis).join('\n')

    const pageBody = {
      parent: { database_id: databaseId },
      properties: {
        Name: { title: [{ text: { content: `${session.date} - ${machineName}` } }] },
        日期: { date: { start: session.date } },
        機器: { rich_text: [{ text: { content: machineName } }] },
        部位: { rich_text: [{ text: { content: machine?.bodyPart || '' } }] },
        訓練組數: { rich_text: [{ text: { content: setsText } }] },
        AI分析: { rich_text: [{ text: { content: aiText || '無' } }] },
      },
    }

    try {
      const r = await fetch('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Notion-Version': '2022-06-28',
        },
        body: JSON.stringify(pageBody),
      })
      const data = await r.json()
      results.push({ machine: machineName, ok: r.ok, id: data.id, error: data.message })
    } catch (err) {
      results.push({ machine: machineName, ok: false, error: err.message })
    }
  }

  return res.status(200).json({ results })
}
