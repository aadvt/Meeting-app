import test from 'node:test'
import assert from 'node:assert/strict'
import { publishAction } from '../lib/agent/integrations/actions.ts'
import { postToSlack } from '../lib/agent/integrations/slack.ts'
import { createJiraIssue } from '../lib/agent/integrations/jira.ts'
import { getVideoUrl } from '../lib/recall.ts'

test('Recall media and integration payloads', async t => {
    for (const k of 'AIRTABLE_TOKEN AIRTABLE_BASE_ID AIRTABLE_TABLE EXCEL_ACCESS_TOKEN EXCEL_WORKBOOK_ID EXCEL_TABLE HUBSPOT_TOKEN JIRA_BASE_URL'.split(' ')) process.env[k] = 'test'
    let body
    let reply = {status_changes:[{code:'done'}], recordings:[{status:{code:'done'}, media_shortcuts:{audio_mixed:{data:{download_url:'audio'}}}}]}
    t.mock.method(globalThis, 'fetch', async (_, options) => {
        body = options.body && JSON.parse(options.body)
        return Response.json(reply, {status: reply ? 200 : 403})
    })
    assert.equal(await getVideoUrl('bot'), 'audio')
    reply = {key:'ENG-1'}
    assert.equal(await createJiraIssue('a\nb','task'), 'test/browse/ENG-1')
    assert.equal(body.fields.summary,'a b')
    await postToSlack('<!channel>')
    assert.equal(body.text,'&lt;!channel&gt;')
    const send = target => publishAction(target,'id','title','owner','=task')
    await send('airtable')
    assert.equal(body.fields.Owner,'owner')
    await send('excel')
    assert.equal(body.values[0][3],"'=task")
    await send('hubspot')
    assert.equal(body.properties.hs_task_subject,'=task')
    reply = null
    await assert.rejects(send('excel'), /403/)
})
