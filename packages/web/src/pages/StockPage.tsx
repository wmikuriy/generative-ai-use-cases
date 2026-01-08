import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Card from '../components/Card';
import Button from '../components/Button';
import Textarea from '../components/Textarea';
import Markdown from '../components/Markdown';
import ButtonCopy from '../components/ButtonCopy';
import Select from '../components/Select';
import useChat from '../hooks/useChat';
import useTyping from '../hooks/useTyping';
import { create } from 'zustand';
import { MODELS } from '../hooks/useModel';
import { getPrompter } from '../prompts';
import queryString from 'query-string';
import { PiChartLine, PiTrendUp, PiTrendDown } from 'react-icons/pi';

type StockData = {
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
};

type StateType = {
  symbols: string;
  setSymbols: (s: string) => void;
  analysisRequest: string;
  setAnalysisRequest: (s: string) => void;
  analysis: string;
  setAnalysis: (s: string) => void;
  stockData: StockData[];
  setStockData: (data: StockData[]) => void;
  clear: () => void;
};

const useStockPageState = create<StateType>((set) => {
  const INIT_STATE = {
    symbols: '',
    analysisRequest: '',
    analysis: '',
    stockData: [],
  };
  return {
    ...INIT_STATE,
    setSymbols: (s: string) => {
      set(() => ({
        symbols: s,
      }));
    },
    setAnalysisRequest: (s: string) => {
      set(() => ({
        analysisRequest: s,
      }));
    },
    setAnalysis: (s: string) => {
      set(() => ({
        analysis: s,
      }));
    },
    setStockData: (data: StockData[]) => {
      set(() => ({
        stockData: data,
      }));
    },
    clear: () => {
      set(INIT_STATE);
    },
  };
});

const StockPage: React.FC = () => {
  const { t } = useTranslation();
  const {
    symbols,
    setSymbols,
    analysisRequest,
    setAnalysisRequest,
    analysis,
    setAnalysis,
    stockData,
    setStockData,
    clear,
  } = useStockPageState();
  const { pathname, search } = useLocation();
  const {
    getModelId,
    setModelId,
    loading,
    messages,
    postChat,
    clear: clearChat,
    updateSystemContextByModel,
  } = useChat(pathname);
  const { setTypingTextInput, typingTextOutput } = useTyping(loading);
  const { modelIds: availableModels, modelDisplayName } = MODELS;
  const modelId = getModelId();
  const prompter = useMemo(() => {
    return getPrompter(modelId);
  }, [modelId]);
  
  const [fetchingStock, setFetchingStock] = useState(false);

  useEffect(() => {
    updateSystemContextByModel();
    // eslint-disable-next-line  react-hooks/exhaustive-deps
  }, [prompter]);

  const disabledExec = useMemo(() => {
    return symbols === '' || loading || stockData.length === 0;
  }, [symbols, loading, stockData]);

  useEffect(() => {
    const _modelId = !modelId ? availableModels[0] : modelId;
    if (search !== '') {
      const params = queryString.parse(search) as any;
      setSymbols(params.symbols ?? '');
      setAnalysisRequest(params.analysisRequest ?? '');

      setModelId(
        availableModels.includes(params.modelId ?? '')
          ? params.modelId!
          : _modelId
      );
    } else {
      setModelId(_modelId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setSymbols, setAnalysisRequest, modelId, availableModels, search]);

  useEffect(() => {
    setTypingTextInput(analysis);
  }, [analysis, setTypingTextInput]);

  // Fetch stock data from API
  const fetchStockData = useCallback(async () => {
    if (!symbols) return;
    
    setFetchingStock(true);
    try {
      const symbolList = symbols.split(',').map(s => s.trim()).filter(s => s);
      const apiEndpoint = import.meta.env.VITE_APP_API_ENDPOINT || '';
      const response = await fetch(
        `${apiEndpoint}/stock?symbols=${symbolList.join(',')}`
      );
      
      if (!response.ok) {
        throw new Error('Failed to fetch stock data');
      }
      
      const data = await response.json();
      setStockData(data.stocks || []);
    } catch (error) {
      console.error('Error fetching stock data:', error);
      // Set mock data as fallback
      setStockData([]);
    } finally {
      setFetchingStock(false);
    }
  }, [symbols, setStockData]);

  const analyzeStock = useCallback(() => {
    if (loading || stockData.length === 0) return;
    
    const symbolList = stockData.map(s => s.symbol);
    const stockDataText = stockData.map(stock => {
      return `銘柄: ${stock.symbol}
現在値: ${stock.price}
変動: ${stock.change} (${stock.changePercent}%)
出来高: ${stock.volume.toLocaleString()}
始値: ${stock.open}
高値: ${stock.high}
安値: ${stock.low}
前日終値: ${stock.previousClose}
日時: ${stock.timestamp}`;
    }).join('\n\n---\n\n');
    
    postChat(
      prompter.stockPrompt({
        symbols: symbolList,
        stockData: stockDataText,
        analysisRequest: analysisRequest || undefined,
      }),
      true
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stockData, analysisRequest, loading]);

  // Display the response in real time
  useEffect(() => {
    if (messages.length === 0) return;
    const _lastMessage = messages[messages.length - 1];
    if (_lastMessage.role !== 'assistant') return;
    const _response = messages[messages.length - 1].content;
    setAnalysis(_response.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  // Execute analysis
  const onClickExec = useCallback(async () => {
    if (loading) return;
    await fetchStockData();
    // Analysis will be triggered after stock data is loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, fetchStockData]);

  // Auto-analyze when stock data is updated
  useEffect(() => {
    if (stockData.length > 0 && !fetchingStock) {
      analyzeStock();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stockData]);

  // Reset
  const onClickClear = useCallback(() => {
    clear();
    clearChat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const formatNumber = (num: number) => {
    return num.toLocaleString('ja-JP', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <div className="grid grid-cols-12">
      <div className="invisible col-span-12 my-0 flex h-0 items-center justify-center text-xl font-semibold lg:visible lg:my-5 lg:h-min print:visible print:my-5 print:h-min">
        {t('stock.title')}
      </div>
      <div className="col-span-12 col-start-1 mx-2 lg:col-span-10 lg:col-start-2 xl:col-span-10 xl:col-start-2">
        <Card label={t('stock.input_section')}>
          <div className="mb-2 flex w-full">
            <Select
              value={modelId}
              onChange={setModelId}
              options={availableModels.map((m) => {
                return { value: m, label: modelDisplayName(m) };
              })}
            />
          </div>

          <div className="mb-2">
            <label className="mb-1 block text-sm font-medium">
              {t('stock.symbols_label')}
            </label>
            <Textarea
              placeholder={t('stock.symbols_placeholder')}
              value={symbols}
              onChange={setSymbols}
              maxHeight={100}
            />
          </div>

          <div className="mb-4">
            <label className="mb-1 block text-sm font-medium">
              {t('stock.analysis_request_label')}
            </label>
            <Textarea
              placeholder={t('stock.analysis_request_placeholder')}
              value={analysisRequest}
              onChange={setAnalysisRequest}
              maxHeight={100}
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button outlined onClick={onClickClear} disabled={loading || fetchingStock}>
              {t('stock.clear')}
            </Button>

            <Button disabled={symbols === '' || loading || fetchingStock} onClick={onClickExec}>
              {fetchingStock ? t('stock.fetching') : t('stock.analyze')}
            </Button>
          </div>
        </Card>

        {/* Stock Data Display */}
        {stockData.length > 0 && (
          <Card label={t('stock.data_section')} className="mt-4">
            <div className="grid gap-4 md:grid-cols-2">
              {stockData.map((stock) => (
                <div
                  key={stock.symbol}
                  className="rounded-lg border border-gray-300 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <PiChartLine className="text-2xl text-blue-600" />
                      <h3 className="text-xl font-bold">{stock.symbol}</h3>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold">
                        {formatNumber(stock.price)}
                      </div>
                      <div
                        className={`flex items-center gap-1 text-sm font-medium ${
                          stock.change >= 0 ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {stock.change >= 0 ? (
                          <PiTrendUp className="text-lg" />
                        ) : (
                          <PiTrendDown className="text-lg" />
                        )}
                        {stock.change >= 0 ? '+' : ''}
                        {formatNumber(stock.change)} ({formatNumber(stock.changePercent)}%)
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <div className="text-gray-600">{t('stock.open')}</div>
                      <div className="font-medium">{formatNumber(stock.open)}</div>
                    </div>
                    <div>
                      <div className="text-gray-600">{t('stock.volume')}</div>
                      <div className="font-medium">{stock.volume.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-gray-600">{t('stock.high')}</div>
                      <div className="font-medium">{formatNumber(stock.high)}</div>
                    </div>
                    <div>
                      <div className="text-gray-600">{t('stock.low')}</div>
                      <div className="font-medium">{formatNumber(stock.low)}</div>
                    </div>
                  </div>
                  
                  <div className="mt-2 text-xs text-gray-500">
                    {t('stock.timestamp')}: {stock.timestamp}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Analysis Result */}
        <Card label={t('stock.analysis_section')} className="mt-4">
          <div className="rounded border border-black/30 p-1.5">
            <Markdown>{typingTextOutput}</Markdown>
            {!loading && analysis === '' && stockData.length === 0 && (
              <div className="text-gray-500">
                {t('stock.result_placeholder')}
              </div>
            )}
            {(loading || fetchingStock) && (
              <div className="border-aws-sky size-5 animate-spin rounded-full border-4 border-t-transparent"></div>
            )}
            <div className="flex w-full justify-end">
              <ButtonCopy text={analysis} interUseCasesKey="text"></ButtonCopy>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default StockPage;
