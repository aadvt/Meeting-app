const settings = {
    airtable: ['AIRTABLE_TOKEN', 'AIRTABLE_BASE_ID', 'AIRTABLE_TABLE'],
    excel: ['EXCEL_ACCESS_TOKEN', 'EXCEL_WORKBOOK_ID', 'EXCEL_TABLE'],
    hubspot: ['HUBSPOT_TOKEN'],
}

export type Destination = keyof typeof settings
export const destinations = Object.keys(settings) as Destination[]

export function missingKeys(target: Destination) {
    return settings[target].filter(key => !process.env[key]?.trim())
}

const segment = (value: string | undefined) => encodeURIComponent(value!.trim())
const cell = (value: string) => /^\s*[=+@-]/.test(value) ? "'" + value : value

export async function publishAction(target: Destination, meeting: string, title: string, owner: string, task: string) {
    if (missingKeys(target).length) throw new Error('Missing integration settings')
    const env = process.env
    let url: string
    let token: string | undefined
    let body: object
    switch (target) {
        case 'airtable':
            url = 'https://api.airtable.com/v0/' + segment(env.AIRTABLE_BASE_ID) + '/' + segment(env.AIRTABLE_TABLE)
            token = env.AIRTABLE_TOKEN
            body = { fields: { Meeting: meeting, Title: title, Owner: owner, Task: task } }
            break
        case 'excel':
            url = 'https://graph.microsoft.com/v1.0/me/drive/items/' + segment(env.EXCEL_WORKBOOK_ID)
                + '/workbook/tables/' + segment(env.EXCEL_TABLE) + '/rows/add'
            token = env.EXCEL_ACCESS_TOKEN
            body = { values: [[meeting, title, owner, task].map(cell)] }
            break
        case 'hubspot':
            url = 'https://api.hubapi.com/crm/v3/objects/tasks'
            token = env.HUBSPOT_TOKEN
            body = { properties: {
                hs_timestamp: new Date(Date.now() + 86400000).toISOString(),
                hs_task_subject: task.slice(0, 200),
                hs_task_body: [task, owner, title, meeting].join('\n'),
                hs_task_status: 'NOT_STARTED', hs_task_type: 'TODO',
            } }
    }
    const response = await fetch(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error(target + ' rejected action (HTTP ' + response.status + ')')
}
