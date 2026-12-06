const sample = {
  homes: 20,
  months: 3,
  bids: [
    {name: 'Clearwater', rate: 150, start: 'Jan 11'},
    {name: 'Blue Current', rate: 160, start: 'Jan 4'}
  ],
  boardNote: 'Both bids cover weekly pool care for 20 homes. Blue Current can start January 4, one week before Clearwater. Its rate is $160 per home per month, compared with $150 for Clearwater. Starting earlier adds $200 a month, or $600 over three months. The board can weigh that premium against the earlier start.'
};
const premiumPerHome = sample.bids[1].rate - sample.bids[0].rate;
const premiumPerMonth = premiumPerHome * sample.homes;
