import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';

const ALPHA_VANTAGE_API_KEY = process.env.ALPHA_VANTAGE_API_KEY || 'demo';

interface StockQuote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  timestamp: string;
  open: number;
  high: number;
  low: number;
  previousClose: number;
}

/**
 * Fetch stock data from Alpha Vantage API
 * Using the free API tier with demo key for development
 * In production, set ALPHA_VANTAGE_API_KEY environment variable
 */
async function fetchStockData(symbol: string): Promise<StockQuote | null> {
  try {
    // Using Alpha Vantage GLOBAL_QUOTE endpoint
    const url = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${ALPHA_VANTAGE_API_KEY}`;
    
    const response = await fetch(url);
    const data = await response.json();
    
    if (data['Global Quote'] && Object.keys(data['Global Quote']).length > 0) {
      const quote = data['Global Quote'];
      
      const price = parseFloat(quote['05. price'] || '0');
      const change = parseFloat(quote['09. change'] || '0');
      const changePercent = parseFloat((quote['10. change percent'] || '0%').replace('%', ''));
      const volume = parseInt(quote['06. volume'] || '0');
      const open = parseFloat(quote['02. open'] || '0');
      const high = parseFloat(quote['03. high'] || '0');
      const low = parseFloat(quote['04. low'] || '0');
      const previousClose = parseFloat(quote['08. previous close'] || '0');
      
      return {
        symbol: quote['01. symbol'] || symbol,
        price,
        change,
        changePercent,
        volume,
        timestamp: quote['07. latest trading day'] || new Date().toISOString().split('T')[0],
        open,
        high,
        low,
        previousClose,
      };
    }
    
    // If API fails or no data, return mock data for demo purposes
    return generateMockStockData(symbol);
  } catch (error) {
    console.error(`Error fetching stock data for ${symbol}:`, error);
    // Return mock data as fallback
    return generateMockStockData(symbol);
  }
}

/**
 * Generate mock stock data for demo/fallback purposes
 */
function generateMockStockData(symbol: string): StockQuote {
  const basePrice = Math.random() * 1000 + 50;
  const change = (Math.random() - 0.5) * 20;
  const changePercent = (change / basePrice) * 100;
  const volume = Math.floor(Math.random() * 10000000) + 1000000;
  
  return {
    symbol: symbol.toUpperCase(),
    price: parseFloat(basePrice.toFixed(2)),
    change: parseFloat(change.toFixed(2)),
    changePercent: parseFloat(changePercent.toFixed(2)),
    volume,
    timestamp: new Date().toISOString().split('T')[0],
    open: parseFloat((basePrice - change).toFixed(2)),
    high: parseFloat((basePrice + Math.abs(change) * 0.5).toFixed(2)),
    low: parseFloat((basePrice - Math.abs(change) * 0.3).toFixed(2)),
    previousClose: parseFloat((basePrice - change).toFixed(2)),
  };
}

/**
 * Lambda handler for stock data API
 */
export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  console.log('Event:', JSON.stringify(event, null, 2));

  try {
    // Get symbols from query parameters
    const symbols = event.queryStringParameters?.symbols;
    
    if (!symbols) {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({
          error: 'Missing required parameter: symbols',
        }),
      };
    }

    // Split symbols by comma and fetch data for each
    const symbolList = symbols.split(',').map(s => s.trim().toUpperCase());
    
    if (symbolList.length === 0 || symbolList.length > 10) {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({
          error: 'Please provide between 1 and 10 stock symbols',
        }),
      };
    }

    // Fetch stock data for all symbols
    const stockDataPromises = symbolList.map(symbol => fetchStockData(symbol));
    const stockData = await Promise.all(stockDataPromises);

    // Filter out null results
    const validStockData = stockData.filter(data => data !== null);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        stocks: validStockData,
        timestamp: new Date().toISOString(),
      }),
    };
  } catch (error) {
    console.error('Error in stock data handler:', error);
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
    };
  }
};
