import {
  PageContainer,
  type ProColumns,
  ProTable,
} from '@ant-design/pro-components';
import {
  Button,
  Col,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  message,
  Popconfirm,
  Radio,
  Row,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import { useState } from 'react';

type RoundingRule = {
  key: string;
  code: string;
  symbol: string;
  name: string;
  scope: string;
  precisionType: 'decimal' | 'significant';
  precision: number;
  mode: 'half-up' | 'half-even' | 'ceil' | 'floor' | 'truncate';
  negativeHandling: 'mathematical' | 'absolute';
  zeroHandling: 'preserve' | 'trim';
  status: '启用' | '停用';
  description?: string;
};

const modes: Record<RoundingRule['mode'], string> = {
  'half-up': '四舍五入（五入）',
  'half-even': '银行家舍入（五成双）',
  ceil: '向上取整',
  floor: '向下取整',
  truncate: '截断',
};

const modeSymbols: Record<RoundingRule['mode'], string> = {
  'half-up': 'HALF_UP',
  'half-even': 'HALF_EVEN',
  ceil: 'CEIL',
  floor: 'FLOOR',
  truncate: 'TRUNCATE',
};

const createRuleSymbol = (
  mode: RoundingRule['mode'],
  precisionType: RoundingRule['precisionType'],
  precision: number,
) =>
  `${modeSymbols[mode]}_${precisionType === 'decimal' ? 'D' : 'S'}${precision}`;

const initialRules: RoundingRule[] = [
  {
    key: 'r1',
    code: 'ROUND-RESULT-3',
    symbol: 'HALF_UP_D3',
    name: '检验结果三位小数',
    scope: '检验结果',
    precisionType: 'decimal',
    precision: 3,
    mode: 'half-up',
    negativeHandling: 'mathematical',
    zeroHandling: 'preserve',
    status: '启用',
    description: '常规定量检验结果显示规则',
  },
  {
    key: 'r2',
    code: 'ROUND-PH-2',
    symbol: 'HALF_EVEN_D2',
    name: 'pH 两位小数',
    scope: '理化检验',
    precisionType: 'decimal',
    precision: 2,
    mode: 'half-even',
    negativeHandling: 'mathematical',
    zeroHandling: 'preserve',
    status: '启用',
    description: '适用于 pH 检测结果',
  },
  {
    key: 'r3',
    code: 'ROUND-TRACE-3SIG',
    symbol: 'HALF_UP_S3',
    name: '痕量结果三位有效数字',
    scope: '痕量分析',
    precisionType: 'significant',
    precision: 3,
    mode: 'half-up',
    negativeHandling: 'mathematical',
    zeroHandling: 'trim',
    status: '启用',
    description: '适用于低浓度检测结果',
  },
  {
    key: 'r4',
    code: 'ROUND-INTERNAL-4',
    symbol: 'TRUNCATE_D4',
    name: '内部计算四位小数',
    scope: '内部计算',
    precisionType: 'decimal',
    precision: 4,
    mode: 'truncate',
    negativeHandling: 'mathematical',
    zeroHandling: 'trim',
    status: '停用',
    description: '内部过程值处理规则',
  },
];

const pow10 = (power: number) => 10n ** BigInt(Math.max(0, power));

const formatRoundedValue = (
  value: number,
  precisionType: RoundingRule['precisionType'],
  precision: number,
  mode: RoundingRule['mode'],
  negativeHandling: RoundingRule['negativeHandling'],
  zeroHandling: RoundingRule['zeroHandling'],
) => {
  if (
    !Number.isFinite(value) ||
    !Number.isInteger(precision) ||
    precision < 0 ||
    precision > 12
  )
    return '—';
  if (value === 0)
    return precisionType === 'decimal' && zeroHandling === 'preserve'
      ? `0.${'0'.repeat(precision)}`
      : '0';

  const negative = value < 0;
  const absolute = Math.abs(value);
  const exponent = Math.floor(Math.log10(absolute));
  const targetScale =
    precisionType === 'decimal' ? precision : precision - exponent - 1;
  const sourceText = absolute.toString().toLowerCase();
  const [coefficientText, exponentText] = sourceText.split('e');
  const sourceExponent = Number(exponentText ?? 0);
  const [integerPart, fractionalPart = ''] = coefficientText.split('.');
  const sourceDigits =
    `${integerPart}${fractionalPart}`.replace(/^0+/, '') || '0';
  const sourceScale = fractionalPart.length - sourceExponent;
  const scaleDifference = sourceScale - targetScale;
  let roundedMagnitude: bigint;

  if (scaleDifference <= 0) {
    roundedMagnitude = BigInt(sourceDigits) * pow10(-scaleDifference);
  } else {
    const divisor = pow10(scaleDifference);
    const sourceInteger = BigInt(sourceDigits);
    const quotient = sourceInteger / divisor;
    const remainder = sourceInteger % divisor;
    const halfComparison = remainder * 2n - divisor;
    const increment =
      mode === 'half-up'
        ? halfComparison >= 0n
        : mode === 'half-even'
          ? halfComparison > 0n ||
            (halfComparison === 0n && quotient % 2n === 1n)
          : mode === 'ceil'
            ? remainder > 0n &&
              !(negative && negativeHandling === 'mathematical')
            : mode === 'floor'
              ? remainder > 0n &&
                negative &&
                negativeHandling === 'mathematical'
              : false;
    roundedMagnitude = quotient + (increment ? 1n : 0n);
  }

  const outputScale = Math.max(0, targetScale);
  const scaledInteger =
    targetScale < 0 ? roundedMagnitude * pow10(-targetScale) : roundedMagnitude;
  let digits = scaledInteger.toString();
  if (outputScale > 0) digits = digits.padStart(outputScale + 1, '0');
  const formatted =
    outputScale > 0
      ? `${digits.slice(0, -outputScale)}.${digits.slice(-outputScale)}`
      : digits;
  const normalized =
    zeroHandling === 'trim' && formatted.includes('.')
      ? formatted.replace(/0+$/, '').replace(/\.$/, '')
      : formatted;
  return `${negative && roundedMagnitude !== 0n ? '-' : ''}${normalized}`;
};

const RoundingRuleManagement = () => {
  const [rules, setRules] = useState(initialRules);
  const [editing, setEditing] = useState<RoundingRule>();
  const [modalOpen, setModalOpen] = useState(false);
  const [previewInput, setPreviewInput] = useState(12.34565);
  const [form] = Form.useForm<RoundingRule>();
  const precisionType = Form.useWatch('precisionType', form) ?? 'decimal';
  const precision = Form.useWatch('precision', form) ?? 3;
  const mode = Form.useWatch('mode', form) ?? 'half-up';
  const negativeHandling =
    Form.useWatch('negativeHandling', form) ?? 'mathematical';
  const zeroHandling = Form.useWatch('zeroHandling', form) ?? 'preserve';
  const [messageApi, contextHolder] = message.useMessage();

  const previewResult = formatRoundedValue(
    previewInput,
    precisionType,
    precision,
    mode,
    negativeHandling,
    zeroHandling,
  );

  const openModal = (record?: RoundingRule) => {
    setEditing(record);
    form.setFieldsValue(
      record
        ? {
            ...record,
            symbol:
              record.symbol ??
              createRuleSymbol(
                record.mode,
                record.precisionType,
                record.precision,
              ),
          }
        : {
            precisionType: 'decimal',
            precision: 3,
            mode: 'half-up',
            symbol: createRuleSymbol('half-up', 'decimal', 3),
            negativeHandling: 'mathematical',
            zeroHandling: 'preserve',
            scope: '检验结果',
          },
    );
    setPreviewInput(-12.34565);
    setModalOpen(true);
  };

  const saveRule = async () => {
    const values = await form.validateFields();
    if (editing) {
      setRules((items) =>
        items.map((item) =>
          item.key === editing.key ? { ...item, ...values } : item,
        ),
      );
    } else {
      setRules((items) => [
        { ...values, key: `r${Date.now()}`, status: '启用' },
        ...items,
      ]);
    }
    setModalOpen(false);
    messageApi.success('修约规则已保存');
  };

  const columns: ProColumns<RoundingRule>[] = [
    { title: '规则编码', dataIndex: 'code', width: 170, copyable: true },
    { title: '符号', dataIndex: 'symbol', width: 150, copyable: true },
    { title: '规则名称', dataIndex: 'name', width: 190 },
    {
      title: '适用对象',
      dataIndex: 'scope',
      width: 130,
      valueType: 'select',
      valueEnum: {
        检验结果: '检验结果',
        理化检验: '理化检验',
        痕量分析: '痕量分析',
        内部计算: '内部计算',
        环境监测: '环境监测',
      },
    },
    {
      title: '修约模式',
      dataIndex: 'mode',
      width: 180,
      search: false,
      render: (_, record) => modes[record.mode],
    },
    {
      title: '精度',
      dataIndex: 'precision',
      width: 130,
      search: false,
      render: (_, record) =>
        `${record.precision}${record.precisionType === 'decimal' ? ' 位小数' : ' 位有效数字'}`,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      valueType: 'select',
      valueEnum: {
        启用: { text: '启用', status: 'Success' },
        停用: { text: '停用', status: 'Default' },
      },
    },
    {
      title: '操作',
      valueType: 'option',
      width: 230,
      fixed: 'right',
      render: (_, record) => [
        <a key="edit" onClick={() => openModal(record)}>
          编辑
        </a>,
        <a
          key="toggle"
          onClick={() =>
            setRules((items) =>
              items.map((item) =>
                item.key === record.key
                  ? {
                      ...item,
                      status: item.status === '启用' ? '停用' : '启用',
                    }
                  : item,
              ),
            )
          }
        >
          {record.status === '启用' ? '停用' : '启用'}
        </a>,
        <Popconfirm
          key="delete"
          title="确认删除该修约规则？"
          onConfirm={() => {
            setRules((items) =>
              items.filter((item) => item.key !== record.key),
            );
            messageApi.success('修约规则已删除');
          }}
        >
          <a>删除</a>
        </Popconfirm>,
      ],
    },
  ];

  return (
    <PageContainer
      title="修约规则管理"
      subTitle="配置检验结果精度、修约模式及适用范围"
    >
      {contextHolder}
      <ProTable<RoundingRule>
        rowKey="key"
        columns={columns}
        dataSource={rules}
        search={{ labelWidth: 'auto' }}
        options={false}
        scroll={{ x: 1100 }}
        pagination={{ pageSize: 8, showSizeChanger: true }}
        toolBarRender={() => [
          <Button key="create" type="primary" onClick={() => openModal()}>
            新增修约规则
          </Button>,
        ]}
      />
      <Modal
        title={editing ? '编辑修约规则' : '新增修约规则'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={saveRule}
        destroyOnHidden
        width={760}
      >
        <Form
          form={form}
          layout="vertical"
          preserve={false}
          onValuesChange={() => {
            const current = form.getFieldsValue();
            if (
              current.mode &&
              current.precisionType &&
              current.precision != null
            ) {
              form.setFieldValue(
                'symbol',
                createRuleSymbol(
                  current.mode,
                  current.precisionType,
                  current.precision,
                ),
              );
            }
          }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="code"
                label="规则编码"
                rules={[
                  { required: true },
                  {
                    pattern: /^[A-Z0-9_-]+$/,
                    message: '请输入大写字母、数字、下划线或短横线',
                  },
                  {
                    validator: (_, value) =>
                      rules.some(
                        (rule) =>
                          rule.code === value && rule.key !== editing?.key,
                      )
                        ? Promise.reject(new Error('规则编码已存在'))
                        : Promise.resolve(),
                  },
                ]}
              >
                <Input placeholder="如 ROUND-RESULT-3" disabled={!!editing} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="symbol"
                label="符号"
                tooltip="根据修约模式和精度自动生成，供其他模块识别和调用"
                rules={[{ required: true, message: '请设置修约规则符号' }]}
              >
                <Input readOnly />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name"
                label="规则名称"
                rules={[{ required: true }]}
              >
                <Input placeholder="请输入规则名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="scope"
                label="适用对象"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    '检验结果',
                    '理化检验',
                    '痕量分析',
                    '内部计算',
                    '环境监测',
                  ].map((value) => ({ label: value, value }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="precisionType"
                label="精度类型"
                rules={[{ required: true }]}
              >
                <Radio.Group
                  options={[
                    { label: '小数位数', value: 'decimal' },
                    { label: '有效数字', value: 'significant' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="precision"
                label={
                  precisionType === 'decimal'
                    ? '保留小数位数'
                    : '保留有效数字位数'
                }
                rules={[
                  { required: true },
                  {
                    validator: (_, value) =>
                      value >= (precisionType === 'significant' ? 1 : 0)
                        ? Promise.resolve()
                        : Promise.reject(new Error('有效数字位数至少为 1')),
                  },
                ]}
              >
                <InputNumber
                  min={precisionType === 'significant' ? 1 : 0}
                  max={12}
                  precision={0}
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="mode"
                label="修约模式"
                rules={[{ required: true }]}
              >
                <Select
                  options={Object.entries(modes).map(([value, label]) => ({
                    value,
                    label,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="negativeHandling"
                label="负数处理"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    {
                      value: 'mathematical',
                      label: '遵循数学方向（向上/向下）',
                    },
                    { value: 'absolute', label: '按绝对值修约后还原符号' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="zeroHandling"
                label="末尾零处理"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: 'preserve', label: '保留末尾零' },
                    { value: 'trim', label: '去除末尾零' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="description" label="规则说明">
                <Input.TextArea rows={2} maxLength={200} showCount />
              </Form.Item>
            </Col>
          </Row>
        </Form>
        <Divider titlePlacement="start" plain>
          修约试算
        </Divider>
        <Space align="center" wrap>
          <Typography.Text>输入值</Typography.Text>
          <InputNumber
            value={previewInput}
            onChange={(value) => setPreviewInput(value ?? 0)}
            precision={10}
            style={{ width: 200 }}
          />
          <Typography.Text type="secondary">→</Typography.Text>
          <Tag color="blue" style={{ fontSize: 16, padding: '5px 12px' }}>
            {previewResult}
          </Tag>
          <Typography.Text type="secondary">按当前参数实时计算</Typography.Text>
        </Space>
        <Typography.Paragraph
          type="secondary"
          style={{ marginTop: 12, marginBottom: 0 }}
        >
          试算仅用于验证当前配置。规则启用后供检验结果处理使用。
        </Typography.Paragraph>
      </Modal>
    </PageContainer>
  );
};

export default RoundingRuleManagement;
