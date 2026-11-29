import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectIntent,
  detectLanguage,
  detectTransactionType,
  extractAmount,
  extractCustomerName,
  normalizeSpeech,
  parseVoiceCommand,
} from '../src/services/voiceParser.ts';

const SAMPLE_CUSTOMERS = [
  { id: 1, name: 'Ramesh', outstanding_balance: 300 },
  { id: 2, name: 'Kumar', outstanding_balance: 500 },
  { id: 3, name: 'Priya', outstanding_balance: 250 },
  { id: 4, name: 'Siva Kumar', outstanding_balance: 150 },
];

describe('Voice Intent Parser', () => {
  it('normalizes currency symbols and punctuation cleanly', () => {
    assert.equal(normalizeSpeech('₹500/- for Ramesh!'), 'rupees 500 for Ramesh');
    assert.equal(normalizeSpeech("Show Ramesh's transactions."), 'Show Ramesh transactions');
  });

  it('detects English, Tamil, and mixed scripts', () => {
    assert.equal(detectLanguage('Ramesh paid 200 rupees'), 'en-IN');
    assert.equal(detectLanguage('ரமேஷ் 500 ரூபாய்'), 'ta-IN');
    assert.equal(detectLanguage('Ramesh 200 ரூபாய் கொடுத்தார்'), 'mixed');
  });

  it('extracts amounts from digits, English words, and Tamil number words', () => {
    assert.equal(extractAmount('Ramesh bought groceries worth 500 rupees'), 500);
    assert.equal(extractAmount('Paid 1,250.50 rupees'), 1250.5);
    assert.equal(extractAmount('Kumar took five hundred rupees on credit'), 500);
    assert.equal(extractAmount('ரமேஷ் ஐநூறு ரூபாய் வாங்கினார்'), 500);
    assert.equal(extractAmount('ரமேஷ் ஆயிரத்து ஐநூறு ரூபாய்'), 1500);
    assert.equal(extractAmount('How much does Ramesh owe?'), null);
  });

  it('parses English credit purchase command', () => {
    const res = parseVoiceCommand('Ramesh bought groceries worth 500 rupees on credit.', SAMPLE_CUSTOMERS);
    assert.equal(res.intent, 'ADD_CREDIT');
    assert.equal(res.transactionType, 'CREDIT');
    assert.equal(res.amount, 500);
    assert.equal(res.matchedCustomer?.name, 'Ramesh');
    assert.equal(res.needsClarification, false);
  });

  it('parses English repayment command', () => {
    const res = parseVoiceCommand('Ramesh paid 200 rupees.', SAMPLE_CUSTOMERS);
    assert.equal(res.intent, 'ADD_REPAYMENT');
    assert.equal(res.transactionType, 'REPAYMENT');
    assert.equal(res.amount, 200);
    assert.equal(res.matchedCustomer?.name, 'Ramesh');
    assert.equal(res.needsClarification, false);
  });

  it('parses English balance, history, lookup, and undo commands', () => {
    const bal = parseVoiceCommand('How much does Ramesh owe?', SAMPLE_CUSTOMERS);
    assert.equal(bal.intent, 'GET_BALANCE');
    assert.equal(bal.matchedCustomer?.name, 'Ramesh');
    assert.equal(bal.needsClarification, false);

    const hist = parseVoiceCommand("Show Ramesh's transactions.", SAMPLE_CUSTOMERS);
    assert.equal(hist.intent, 'GET_CUSTOMER_HISTORY');
    assert.equal(hist.matchedCustomer?.name, 'Ramesh');

    const lookup = parseVoiceCommand('Find customer Priya.', SAMPLE_CUSTOMERS);
    assert.equal(lookup.intent, 'SEARCH_CUSTOMER');
    assert.equal(lookup.matchedCustomer?.name, 'Priya');

    const undo = parseVoiceCommand('Undo the last transaction.', SAMPLE_CUSTOMERS);
    assert.equal(undo.intent, 'UNDO_LAST_TRANSACTION');
    assert.equal(undo.needsClarification, false);
  });

  it('parses correction command against active draft', () => {
    const first = parseVoiceCommand('Ramesh bought groceries worth 500 rupees on credit.', SAMPLE_CUSTOMERS);
    const corrected = parseVoiceCommand('Change the amount to 600 rupees.', SAMPLE_CUSTOMERS, first);
    assert.equal(corrected.intent, 'ADD_CREDIT');
    assert.equal(corrected.matchedCustomer?.name, 'Ramesh');
    assert.equal(corrected.amount, 600);
    assert.equal(corrected.wasCorrected, true);
  });

  it('parses Tamil credit, repayment, and balance queries', () => {
    const taCredit = parseVoiceCommand('ரமேஷ் 500 ரூபாய்க்கு கடன் வாங்கினார்.', SAMPLE_CUSTOMERS);
    assert.equal(taCredit.intent, 'ADD_CREDIT');
    assert.equal(taCredit.amount, 500);
    assert.equal(taCredit.matchedCustomer?.name, 'Ramesh');
    assert.equal(taCredit.needsClarification, false);

    const taRepay = parseVoiceCommand('ரமேஷ் 200 ரூபாய் கொடுத்தார்.', SAMPLE_CUSTOMERS);
    assert.equal(taRepay.intent, 'ADD_REPAYMENT');
    assert.equal(taRepay.amount, 200);
    assert.equal(taRepay.matchedCustomer?.name, 'Ramesh');
    assert.equal(taRepay.needsClarification, false);

    const taBal = parseVoiceCommand('ரமேஷ் எவ்வளவு கடன் வைத்திருக்கிறார்?', SAMPLE_CUSTOMERS);
    assert.equal(taBal.intent, 'GET_BALANCE');
    assert.equal(taBal.matchedCustomer?.name, 'Ramesh');
    assert.equal(taBal.needsClarification, false);
  });

  it('parses Tamil-English mixed (Tanglish) commands', () => {
    const mixCredit = parseVoiceCommand('Ramesh 500 ரூபாய்க்கு வாங்கினார்.', SAMPLE_CUSTOMERS);
    assert.equal(mixCredit.intent, 'ADD_CREDIT');
    assert.equal(mixCredit.amount, 500);
    assert.equal(mixCredit.matchedCustomer?.name, 'Ramesh');

    const mixRepay = parseVoiceCommand('Ramesh 200 rupees pay pannitar.', SAMPLE_CUSTOMERS);
    assert.equal(mixRepay.intent, 'ADD_REPAYMENT');
    assert.equal(mixRepay.amount, 200);
    assert.equal(mixRepay.matchedCustomer?.name, 'Ramesh');
  });

  it('handles multi-word customer names and ambiguous matches safely', () => {
    const multi = parseVoiceCommand('Siva Kumar paid 100 rupees', SAMPLE_CUSTOMERS);
    assert.equal(multi.matchedCustomer?.name, 'Siva Kumar');
    assert.equal(multi.needsClarification, false);

    const ambiguousList = [
      { id: 10, name: 'Ramesh K', outstanding_balance: 200 },
      { id: 11, name: 'Ramesh S', outstanding_balance: 400 },
    ];
    const ambig = parseVoiceCommand('Ramesh paid 100 rupees', ambiguousList);
    assert.equal(ambig.needsClarification, true);
    assert.equal(ambig.clarificationReason, 'AMBIGUOUS_CUSTOMER');
    assert.equal(ambig.ambiguousCustomers.length, 2);
  });

  it('never fabricates missing amounts or unknown customers', () => {
    const missingAmt = parseVoiceCommand('Ramesh bought groceries on credit', SAMPLE_CUSTOMERS);
    assert.equal(missingAmt.amount, null);
    assert.equal(missingAmt.needsClarification, true);
    assert.equal(missingAmt.clarificationReason, 'MISSING_AMOUNT');

    const unknownCust = parseVoiceCommand('Arun paid 300 rupees', SAMPLE_CUSTOMERS);
    assert.equal(unknownCust.matchedCustomer, null);
    assert.equal(unknownCust.extractedCustomerName, 'Arun');
    assert.equal(unknownCust.needsClarification, true);
    assert.equal(unknownCust.clarificationReason, 'UNKNOWN_CUSTOMER');

    const ext = extractCustomerName('Arun', SAMPLE_CUSTOMERS);
    assert.equal(ext.matchedCustomer, null);
    assert.equal(detectTransactionType('random words'), null);
    assert.equal(detectIntent('hello there'), 'UNKNOWN');
  });
});
