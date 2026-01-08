export type StockSymbol = string;

export type StockPrice = {
  symbol: StockSymbol;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  timestamp: string;
};

export type StockHistoricalData = {
  symbol: StockSymbol;
  dates: string[];
  prices: number[];
  volumes: number[];
};

export type MarketData = {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  date: string;
};

export type StockInfo = {
  symbol: StockSymbol;
  name: string;
  currency: string;
  exchange: string;
  currentPrice: StockPrice;
  historicalData?: StockHistoricalData;
  marketData?: MarketData[];
};

export type StockAnalysisRequest = {
  symbols: StockSymbol[];
  analysis: string;
};

export type StockAnalysisResponse = {
  analysis: string;
  stockData: StockInfo[];
};
