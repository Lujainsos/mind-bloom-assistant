/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  code?: string
}

const Email = ({ code }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your MindEase student verification code</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Verify your student status</Heading>
        <Text style={text}>
          Use the code below to confirm your student email and unlock the MindEase Student plan.
          The code expires in 15 minutes.
        </Text>
        <Section style={codeBox}>
          <Text style={codeText}>{code ?? '------'}</Text>
        </Section>
        <Text style={text}>
          If you didn't request this, you can safely ignore this email — your account is unchanged.
        </Text>
        <Hr style={hr} />
        <Text style={footer}>MindEase — your gentle space for mental wellbeing 💜</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Your MindEase student verification code',
  displayName: 'Student verification code',
  previewData: { code: '123456' },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: "'Quicksand', 'Nunito', Arial, sans-serif",
}
const container = { padding: '32px 28px', maxWidth: '520px' }
const h1 = { color: 'hsl(252, 30%, 15%)', fontSize: '22px', fontWeight: 700, margin: '0 0 16px' }
const text = { color: 'hsl(252, 15%, 35%)', fontSize: '15px', lineHeight: '24px', margin: '12px 0' }
const codeBox = {
  background: 'hsl(252, 25%, 96%)',
  border: '1px solid hsl(252, 40%, 85%)',
  borderRadius: '16px',
  padding: '20px',
  textAlign: 'center' as const,
  margin: '20px 0',
}
const codeText = {
  color: 'hsl(252, 40%, 45%)',
  fontSize: '32px',
  fontWeight: 700,
  letterSpacing: '8px',
  margin: 0,
}
const hr = { borderColor: 'hsl(252, 25%, 90%)', margin: '24px 0' }
const footer = { color: 'hsl(252, 15%, 55%)', fontSize: '12px', textAlign: 'center' as const }