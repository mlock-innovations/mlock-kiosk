import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What can I store in the locker?',
    answer: 'You can store bags, luggage, laptops, documents, and personal items. Do not store perishable food, liquids, flammable materials, or valuables exceeding ₹10,000 in declared value.',
  },
  {
    question: 'What are the locker dimensions?',
    answer: 'Small: 30cm × 30cm × 45cm — fits a small backpack or handbag. Medium: 40cm × 40cm × 60cm — fits a cabin bag or laptop bag. Large: 60cm × 50cm × 90cm — fits a large suitcase or sports bag.',
  },
  {
    question: 'What happens if I am late to collect my items?',
    answer: 'Your booking will expire and the locker will be locked. Your items remain safe inside. You can extend your booking from this screen or the app. If your booking has expired, contact our operations team using the number on this screen.',
  },
  {
    question: 'Can I cancel my booking?',
    answer: 'You can cancel an upcoming booking through the MLock app before the booking starts for a full refund. Once a booking is active, cancellations are not available but you can end it early — unused time is not refunded.',
  },
  {
    question: 'How does payment work?',
    answer: 'We accept payment via UPI — scan the QR code shown on screen with any UPI app (PhonePe, GPay, Paytm, BHIM, etc.). Payment is confirmed instantly. You can also pay through the MLock app using UPI, debit card, or your MLock wallet.',
  },
  {
    question: 'Is there CCTV at this station?',
    answer: 'Yes. This station is monitored by CCTV cameras 24 hours a day, 7 days a week. Camera footage is stored securely and reviewed only in cases of reported incidents.',
  },
  {
    question: 'What if I forgot my phone number?',
    answer: 'Your booking is linked to your registered phone number. If you cannot remember it, please call our operations helpline and our team will verify your identity and assist you.',
  },
  {
    question: 'Is my locker insured?',
    answer: 'MLock provides basic coverage up to ₹5,000 for items stored in our lockers. For high-value items, we recommend separate insurance. Full terms are available at mlock.in/terms.',
  },
];

export default function HelpScreen() {
  const navigate = useNavigate();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px',
        boxSizing: 'border-box',
        gap: '20px',
        overflowY: 'auto',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
        <button
          onClick={() => navigate('/')}
          style={{
            background: '#1e293b', border: 'none', borderRadius: '10px',
            color: '#f8fafc', fontSize: '18px', padding: '10px 18px', cursor: 'pointer',
          }}
        >
          ← Back
        </button>
        <div style={{ fontSize: '24px', fontWeight: 800, color: '#f8fafc' }}>Get Help</div>
      </div>

      {/* Emergency contact */}
      <div
        style={{
          background: '#1e293b',
          borderRadius: '16px',
          padding: '20px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        <div>
          <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '4px' }}>
            Operations helpline — available 9am to 9pm
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#f8fafc' }}>
            1800-XXX-XXXX
          </div>
          <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
            For emergencies outside hours, call 112
          </div>
        </div>
        <div style={{ fontSize: '48px' }}>📞</div>
      </div>

      {/* Station address */}
      <div
        style={{
          background: '#1e293b',
          borderRadius: '16px',
          padding: '16px 24px',
          flexShrink: 0,
        }}
      >
        <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '4px' }}>This station</div>
        <div style={{ fontSize: '16px', fontWeight: 600, color: '#f8fafc' }}>
          MLock Test Station — Indore Central
        </div>
        <div style={{ fontSize: '13px', color: '#94a3b8', marginTop: '2px' }}>
          Share your what3words location with emergency services if needed
        </div>
      </div>

      {/* FAQ */}
      <div style={{ fontSize: '16px', fontWeight: 700, color: '#94a3b8', flexShrink: 0 }}>
        Frequently Asked Questions
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {FAQ_ITEMS.map((item, index) => (
          <div
            key={index}
            style={{
              background: '#1e293b',
              borderRadius: '12px',
              overflow: 'hidden',
              border: openIndex === index ? '1px solid #334155' : '1px solid transparent',
            }}
          >
            <button
              onClick={() => setOpenIndex(openIndex === index ? null : index)}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                color: '#f8fafc',
                fontSize: '16px',
                fontWeight: 600,
                padding: '18px 20px',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                textAlign: 'left',
                gap: '12px',
              }}
            >
              <span>{item.question}</span>
              <span style={{ fontSize: '20px', flexShrink: 0, color: '#475569' }}>
                {openIndex === index ? '▲' : '▼'}
              </span>
            </button>
            {openIndex === index && (
              <div
                style={{
                  padding: '0 20px 18px 20px',
                  fontSize: '14px',
                  color: '#94a3b8',
                  lineHeight: 1.6,
                  borderTop: '1px solid #334155',
                  paddingTop: '14px',
                }}
              >
                {item.answer}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
