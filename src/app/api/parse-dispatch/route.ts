import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const { text } = await req.json()
  if (!text) return NextResponse.json({ error: 'テキストが必要です' }, { status: 400 })

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: `以下の配車連絡文を解析して、JSON形式で出力してください。
休みのドライバーは除外してください。

配車連絡文:
${text}

出力形式（JSONのみ、マークダウン不要）:
{"assignments":[{"vehicle_number":"車番","driver_name":"ドライバー名（さん抜き）","routes":[{"sequence":1,"from":"積み地","to":"降ろし地"}]}]}

ルール:
- 車番は数字のみ（例: 181）
- ドライバー名は「さん」「氏」を除いた名前のみ
- 「休み」のドライバーは除外
- 複数便はroutesに順番通り追加
- 「→」はfromとtoの区切り
- 解析できない場合はその項目を空文字にする`,
        },
      ],
    })

    const content = message.content[0]
    if (content.type !== 'text') {
      console.error('Unexpected content type:', content.type)
      return NextResponse.json({ error: '解析失敗: レスポンス形式が不正' }, { status: 500 })
    }

    // マークダウンコードブロックを除去
    let jsonText = content.text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()

    const jsonMatch = jsonText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      console.error('JSON not found in response:', content.text)
      return NextResponse.json({ error: '解析失敗: JSONが見つかりません', raw: content.text }, { status: 500 })
    }

    const parsed = JSON.parse(jsonMatch[0])
    return NextResponse.json(parsed)

  } catch (e) {
    const err = e as Error
    console.error('Parse dispatch error:', err.message)
    return NextResponse.json({ error: `解析失敗: ${err.message}` }, { status: 500 })
  }
}
